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
        return jsonify(error="API key belum diisi di file .env"), 503
    hasil = (request.get_json(silent=True) or {}).get("hasil", [])[:10]
    prompt = (
        "Kamu dosen statistika. Dalam bahasa Indonesia, teks polos tanpa markdown: "
        "(1) rangkum semua hasil berikut beserta interpretasinya; (2) buat satu soal "
        "studi kasus untuk tiap hasil dengan parameter yang sama; (3) beri kunci "
        "jawaban bertahap. Jangan mengubah angka hasil.\n\n" + "\n".join(map(str, hasil))
    )
    try:
        with genai.Client() as client:
            r = client.models.generate_content(model="gemini-3.8-flash", contents=prompt)
        return jsonify(teks=r.text)
    except Exception as e:  # kuota habis, key salah, atau jaringan putus
        return jsonify(error=f"AI gagal: {e}"), 502


if __name__ == "__main__":
    app.run(debug=True)
