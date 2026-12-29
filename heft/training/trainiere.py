"""Trainiert das Zeichennetz mit reinem numpy. Aufruf: python3 trainiere.py <Ordner mit t*.x/.y> <Ziel.json> [Versteckt] [Runden]"""
import base64, glob, json, os, sys, time
import numpy as np

ordner, ziel = sys.argv[1], sys.argv[2]
H = int(sys.argv[3]) if len(sys.argv) > 3 else 160
RUNDEN = int(sys.argv[4]) if len(sys.argv) > 4 else 6
teile = sorted(glob.glob(os.path.join(ordner, "t*.y")))
Y = np.concatenate([np.fromfile(f, np.uint8) for f in teile]).astype(np.int64)
X = np.concatenate([np.fromfile(f[:-1] + "x", np.float32) for f in teile]).reshape(len(Y), -1)
K, D = int(Y.max()) + 1, X.shape[1]
rng = np.random.default_rng(1)
n_test = 20000
Xt, Yt, X, Y = X[:n_test], Y[:n_test], X[n_test:], Y[n_test:]
print("Daten", X.shape, "Klassen", K)

W1 = rng.normal(0, np.sqrt(2 / D), (D, H)).astype(np.float32)
B1 = np.zeros(H, np.float32)
W2 = rng.normal(0, np.sqrt(1 / H), (H, K)).astype(np.float32)
B2 = np.zeros(K, np.float32)
P = [W1, B1, W2, B2]
M = [np.zeros_like(p) for p in P]
V = [np.zeros_like(p) for p in P]


def vor(x):
    h = np.maximum(x @ W1 + B1, 0)
    return h, h @ W2 + B2


def genau(x, y):
    return float((vor(x)[1].argmax(1) == y).mean())


B, t, start = 256, 0, time.time()
schritte = RUNDEN * (len(Y) // B)
for runde in range(RUNDEN):
    lauf = rng.permutation(len(Y))
    for i in range(0, len(Y) - B + 1, B):
        j = lauf[i : i + B]
        x, y = X[j], Y[j]
        h, z = vor(x)
        # Ein Teil der Zwischenwerte fällt aus, damit das Netz sich nicht auf einzelne Merkmale verlässt
        maske = (rng.random(h.shape, np.float32) > 0.15).astype(np.float32) / 0.85
        h = h * maske
        z = h @ W2 + B2
        e = np.exp(z - z.max(1, keepdims=True))
        e /= e.sum(1, keepdims=True)
        soll = np.full_like(e, 0.05 / K)
        soll[np.arange(B), y] += 0.95
        g = (e - soll) / B
        gh = (g @ W2.T) * (h > 0) * maske
        G = [x.T @ gh, gh.sum(0), h.T @ g, g.sum(0)]
        t += 1
        lr = 2e-3 * 0.5 * (1 + np.cos(np.pi * t / schritte)) + 1e-5
        for p, m, v, d in zip(P, M, V, G):
            m += 0.1 * (d - m)
            v += 0.001 * (d * d - v)
            p -= lr * (m / (1 - 0.9**t)) / (np.sqrt(v / (1 - 0.999**t)) + 1e-8)
            if p.ndim == 2:
                p -= lr * 0.01 * p
    print(f"Runde {runde + 1}: {genau(Xt, Yt):.4f}  {time.time() - start:.0f} s", flush=True)

# Acht Bit je Gewicht reichen, eine Skala je Spalte
def packe(w):
    s = np.abs(w).max(0) / 127
    return {"s": [float(f"{v:.5g}") for v in s], "w": base64.b64encode(np.round(w / s).astype(np.int8).tobytes()).decode()}


json.dump({"ein": D, "mitte": H, "aus": K, "a": packe(W1), "ab": [float(f"{v:.4g}") for v in B1], "b": packe(W2), "bb": [float(f"{v:.4g}") for v in B2]}, open(ziel, "w"), separators=(",", ":"))
print("Größe", os.path.getsize(ziel) // 1024, "kB")
