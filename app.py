import os
import re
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

GAYA = (
    "Kamu dosen statistika. Pakai bahasa Indonesia yang jelas, ringkas, dan mudah dipahami. "
    "Teks polos: dilarang memakai markdown (tanda bintang, pagar, tabel), LaTeX, dan emoji. "
    "Tulis judul bagian dengan huruf kapital, beri satu baris kosong antarbagian, dan "
    "satu rumus per baris memakai simbol biasa seperti C(6,2), x, ^, ≤, ≥, μ, σ². "
    "Desimal ditulis dengan koma. Jangan mengubah angka hasil, dan ambil nilai peluang "
    "dari tabel acuan."
)

FORMAT_RANGKUMAN = """Untuk tiap hasil perhitungan, ikuti susunan ini:

RANGKUMAN DISTRIBUSI (nama distribusi)

PENGERTIAN
Dua kalimat.

SYARAT PEMAKAIAN
1. ...
2. ...

DIKETAHUI
Satu parameter per baris beserta artinya.

RUMUS DAN HASIL
Peluang yang dicari, rata-rata, varians, standar deviasi. Tiap rumus diikuti substitusi angka.

KESIMPULAN
Dua atau tiga kalimat arti angkanya."""

FORMAT_SOAL = """Untuk tiap hasil perhitungan, buat satu studi kasus seperti contoh di buku:

STUDI KASUS (nama distribusi)
Cerita singkat 2-3 kalimat dari kehidupan nyata, memakai parameter yang sama.

PERTANYAAN
a. Peluang tepat sejumlah tertentu
b. Peluang paling banyak sejumlah tertentu
c. Peluang paling sedikit sejumlah tertentu
d. Rata-rata, varians, dan standar deviasi

DIKETAHUI
Satu parameter per baris.

JAWABAN
Jawab a sampai d berurutan: tulis rumus, substitusi angka, hasil, lalu satu kalimat kesimpulan.

Untuk distribusi kontinu, ganti pertanyaan a dengan peluang di antara dua nilai."""


def acuan(baris):
    """Menghitung tabel peluang supaya AI tidak menghitung sendiri."""
    try:
        nama, param = str(baris).split(";")[:2]
        nama = nama.strip().lower()
        p = {k: float(v) for k, v in re.findall(r"(\w+)=([-\d.e+]+)", param)}
        p = {k: int(v) if k in ("n", "N", "S") else v for k, v in p.items()}
        d = DIST[nama](p)
        if nama in DISKRIT:
            awal = int(d.ppf(0.0001))
            akhir = min(int(d.ppf(0.9999)), awal + 15)
            return "\n".join(
                f"x={k}: P(X=x)={d.pmf(k):.4f}, P(X<=x)={d.cdf(k):.4f}, P(X>=x)={d.sf(k - 1):.4f}"
                for k in range(awal, akhir + 1)
            )
        titik = [float(d.mean() + i * d.std()) for i in (-2, -1, 0, 1, 2)]
        return "\n".join(
            f"x={x:.4f}: P(X<=x)={d.cdf(x):.4f}, P(X>=x)={d.sf(x):.4f}" for x in titik
        )
    except (KeyError, TypeError, ValueError):
        return ""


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
    susunan = FORMAT_SOAL if data.get("mode") == "soal" else FORMAT_RANGKUMAN

    isi = "\n\n".join(f"Hasil: {h}\nTabel acuan:\n{acuan(h)}" for h in hasil)
    prompt = f"{GAYA}\n\n{susunan}\n\n{isi}"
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
