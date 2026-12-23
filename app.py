import os

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
from google import genai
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

# dicoba berurutan kalau model sebelumnya penuh atau gagal
MODEL = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]

PERINTAH = {
    "rangkuman": "Rangkum semua hasil berikut beserta interpretasinya secara singkat.",
    "soal": "Buat satu soal studi kasus untuk tiap hasil dengan parameter yang sama. "
            "Setelah semua soal, tulis KUNCI JAWABAN bertahap.",
}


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
        geser = 1 if nama in DISKRIT else 0
        if op == "eq":
            p = d.pmf(a)
        elif op == "le":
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
    perintah = PERINTAH.get(data.get("jenis"), PERINTAH["rangkuman"])
    hasil = "\n".join(map(str, data.get("hasil", [])[:10]))
    prompt = (
        "Kamu dosen statistika. Jawab dalam bahasa Indonesia, teks polos tanpa markdown. "
        f"{perintah} Jangan mengubah angka hasil.\n\n{hasil}"
    )
    for model in MODEL:
        try:
            with genai.Client() as client:
                r = client.models.generate_content(model=model, contents=prompt)
            return jsonify(teks=r.text)
        except Exception as e:
            print(f"{model} gagal: {e}")
    return jsonify(error="AI sedang sibuk atau kuota habis. Coba lagi beberapa menit lagi."), 502


if __name__ == "__main__":
    app.run(debug=True)
