import os
import time

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
from google import genai
from google.genai import errors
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

# Prioritas model: bisa dioverride lewat GEMINI_MODELS di .env (pisahkan koma)
env_models = [m.strip() for m in os.getenv("GEMINI_MODELS", "").split(",") if m.strip()]
MODELS = env_models or [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash-lite",
]

INSTRUKSI = {
    "rangkuman": (
        "Kamu asisten dosen statistika yang ramah dan jelas. "
        "Buat bagian RANGKUMAN HASIL saja (jangan buat soal). "
        "Jelaskan arti parameter, nilai peluang, rata-rata, varians, dan interpretasi singkat "
        "dengan bahasa Indonesia yang santai namun akurat. Teks polos tanpa markdown. "
        "Jangan mengubah angka hasil."
    ),
    "soal": (
        "Kamu asisten dosen statistika yang ramah dan jelas. "
        "Buat bagian SOAL STUDI KASUS saja (jangan mengulang rangkuman panjang). "
        "Buat satu soal cerita realistis untuk tiap hasil dengan parameter yang sama, "
        "lalu di bagian bawah tulis KUNCI JAWABAN langkah demi langkah. "
        "Teks polos tanpa markdown. Jangan mengubah angka hasil."
    ),
}


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/hitung")
def hitung():
    try:
        data = request.get_json(silent=True) or {}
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
        elif op == "bt":
            p = d.cdf(b) - d.cdf(a - geser)
        else:
            return jsonify(error="Operator tidak valid"), 400
        return jsonify(p=float(p))
    except (KeyError, TypeError, ValueError, ZeroDivisionError):
        return jsonify(error="Isian tidak valid"), 400


def _panggil_gemini(prompt: str) -> str | None:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return None

    client = genai.Client(api_key=api_key)
    for model in MODELS:
        for percobaan in range(2):
            try:
                resp = client.models.generate_content(model=model, contents=prompt)
                teks = (resp.text or "").strip()
                if teks:
                    return teks
            except errors.APIError as e:
                kode = getattr(e, "code", None)
                print(f"[AI] {model} gagal (percobaan {percobaan + 1}, kode {kode}): {e}")
                if kode in (401, 403, 404):
                    break
                time.sleep(0.8 * (percobaan + 1))
            except Exception as e:
                print(f"[AI] {model} error tak terduga: {e}")
                time.sleep(0.5)
    return None


@app.post("/api/ai")
def ai():
    data = request.get_json(silent=True) or {}
    jenis = data.get("jenis") if data.get("jenis") in INSTRUKSI else "rangkuman"
    hasil_raw = data.get("hasil")
    if not isinstance(hasil_raw, list) or not hasil_raw:
        return jsonify(error="Belum ada hasil perhitungan untuk diproses."), 400

    hasil = "\n".join(f"- {item}" for item in map(str, hasil_raw[-10:]))
    prompt = f"{INSTRUKSI[jenis]}\n\nData hasil:\n{hasil}"

    teks = _panggil_gemini(prompt)
    if teks:
        return jsonify(teks=teks, sumber="gemini", jenis=jenis)

    # Fallback lokal agar UI tetap berguna saat 503 / kuota habis / API key kosong
    if jenis == "rangkuman":
        fallback = (
            "Layanan AI sedang sibuk (503/kuota), berikut rangkuman otomatis dari data tersimpan:\n\n"
            + "\n".join(
                f"{i + 1}. {row} -> Artinya peluang dan sebaran dihitung sesuai parameter tersebut."
                for i, row in enumerate(map(str, hasil_raw[-10:]))
            )
        )
    else:
        fallback = (
            "Layanan AI sedang sibuk (503/kuota), berikut draf studi kasus dari data tersimpan:\n\n"
            + "\n".join(
                f"Soal {i + 1}: Berdasarkan data ({row}), tentukan interpretasi peluang dan nilai harapannya.\n"
                f"Kunci jawaban {i + 1}: Gunakan rumus distribusi sesuai parameter pada catatan tersebut."
                for i, row in enumerate(map(str, hasil_raw[-10:]))
            )
        )
    return jsonify(teks=fallback, sumber="fallback", jenis=jenis)


if __name__ == "__main__":
    app.run(debug=True)
