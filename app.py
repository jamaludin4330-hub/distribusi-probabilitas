import os
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
from google import genai
from google.genai import types
from scipy import stats

load_dotenv()
app = Flask(__name__, static_folder="public/static", static_url_path="/static")

DIST = {
    "binomial": lambda p: stats.binom(p["n"], p["p"]),
    "hipergeometrik": lambda p: stats.hypergeom(p["N"], p["S"], p["n"]),
    "geometrik": lambda p: stats.geom(p["p"]),
    "poisson": lambda p: stats.poisson(p["l"]),
    "normal": lambda p: stats.norm(p["m"], p["s"]),
    "uniform": lambda p: stats.uniform(p["lo"], p["hi"] - p["lo"]),
    "gamma": lambda p: stats.gamma(p["k"], scale=p["t"]),
    "beta": lambda p: stats.beta(p["a"], p["b"]),
}
DISKRIT = {"binomial", "hipergeometrik", "geometrik", "poisson"}
MODELS = ("gemini-3.5-flash-lite", "gemini-3.8-flash")  # yang cepat dulu, lalu cadangan


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/hitung")
def hitung():
    try:
        data = request.get_json()
        nama, op = data["dist"], data["op"]
        d = DIST[nama](data["p"])
        a, b = data["a"], data["b"]
        geser = 1 if nama in DISKRIT else 0  # P(X >= a) diskrit menyertakan a
        if op == "eq":
            p = d.pmf(a)
        elif op == "le":
            # pada data diskrit, isian "x atau a" dipakai sebagai batas
            p = d.cdf(a if nama in DISKRIT else b)
        elif op == "ge":
            p = d.sf(a - geser)
        else:
            p = d.cdf(b) - d.cdf(a - geser)
        return jsonify(p=float(p))
    except (KeyError, TypeError, ValueError):
        return jsonify(error="Isian tidak valid"), 400


@app.post("/api/ai")
def ai():
    if not os.getenv("GEMINI_API_KEY"):
        return jsonify(error="API key belum diisi"), 503
    data = request.get_json(silent=True) or {}
    hasil = data.get("hasil", [])[:10]
    mode = data.get("mode", "rangkuman")

    gaya = (
        "Kamu asisten belajar statistika yang ramah. Pakai bahasa Indonesia santai "
        "seperti ngobrol dengan teman (nih, yuk, kita, gak), tetap akurat. "
        "Teks polos tanpa markdown, tanpa daftar, tanpa emoji. Tulis dalam paragraf "
        "pendek yang dipisah satu baris kosong. Jangan mengubah angka hasil. "
        "Tulis desimal dengan koma."
    )
    if mode == "soal":
        tugas = (
            "Buat satu soal studi kasus dari kehidupan sehari-hari untuk tiap hasil "
            "dengan parameter yang sama, lalu jelaskan kunci jawabannya langkah demi "
            "langkah. Akhiri dengan ajakan singkat untuk mencoba atau bertanya."
        )
    else:
        tugas = (
            "Buka dengan sapaan singkat. Lalu jelaskan arti setiap angka (parameter, "
            "peluang, rata-rata, varian), kapan distribusi itu cocok dipakai, dan "
            "perbandingan sederhana antara rata-rata dan varian. Tutup dengan "
            "pertanyaan apakah sudah jelas."
        )

    prompt = f"{gaya}\n\n{tugas}\n\nHasil perhitungan:\n" + "\n".join(map(str, hasil))
    try:
        opsi = types.HttpOptions(
            timeout=20000,  # maksimal 20 detik per model
            retry_options=types.HttpRetryOptions(attempts=1),  # tanpa coba ulang
        )
        with genai.Client(http_options=opsi) as client:
            # kalau model pertama gagal, otomatis pindah ke model cadangan
            for model in MODELS:
                try:
                    r = client.models.generate_content(model=model, contents=prompt)
                    return jsonify(teks=r.text)
                except Exception as e:  # server penuh, kuota habis, atau jaringan putus
                    app.logger.warning("Model %s gagal: %s", model, e)
    except Exception as e:  # klien gagal dibuat
        app.logger.warning("Klien Gemini gagal: %s", e)
    return jsonify(error="AI sedang sibuk atau tidak bisa dihubungi. Coba lagi sebentar."), 502


if __name__ == "__main__":
    app.run(debug=True)
