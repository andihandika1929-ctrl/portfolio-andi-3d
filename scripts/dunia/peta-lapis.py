# garis kontur peta Sumatra -> lapisan kayu (dibaca bl/kamar.py). pakai: python scripts/dunia/peta-lapis.py
import json, os
import cv2
import numpy as np

A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../.out/peta')
j = json.load(open(os.path.join(A, 'sumatra.json')))
H = np.fromfile(os.path.join(A, 'sumatra.bin'), np.float32).reshape(j['h'], j['w'])
H = np.maximum(H, -50)
besar = 2
G = cv2.resize(H, None, fx=besar, fy=besar, interpolation=cv2.INTER_CUBIC)
#batas tinggi (m), kehalusan, luas terkecil (piksel), warna
LAPIS = [(0.6, 1.6, 26, '#e7cfa6'), (130, 3.2, 60, '#dcbd8c'), (420, 3.6, 60, '#cfa873'), (850, 3.6, 50, '#bf925c'), (1350, 3.2, 40, '#a97b49'), (2000, 2.6, 30, '#8e6239')]
out = []
for t, hal, luas, warna in LAPIS:
    B = cv2.GaussianBlur(G, (0, 0), hal)
    M = (B > t).astype(np.uint8)
    #danau besar (Toba) tetap berlubang
    if 130 < t < 1000:
        dx, dy = cv2.Sobel(G, cv2.CV_32F, 1, 0), cv2.Sobel(G, cv2.CV_32F, 0, 1)
        rata = ((np.abs(dx) + np.abs(dy) < 1.5) & (G > 300) & (G < 960)).astype(np.uint8)
        rata = cv2.morphologyEx(rata, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(rata)
        for i in range(1, n):
            if st[i, cv2.CC_STAT_AREA] > 120:
                M[cv2.dilate((lab == i).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0] = 0
    M[[0, -1], :] = 0
    M[:, [0, -1]] = 0
    M[:3], M[-3:], M[:, :3], M[:, -3:] = 0, 0, 0, 0
    c, _ = cv2.findContours(M, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    garis = []
    for k in c:
        if cv2.contourArea(k) < luas * besar:
            continue
        #haluskan bentuk tangga piksel lalu buang titik yang tidak perlu
        p = k[:, 0].astype(np.float32)
        q = np.concatenate([p[-6:], p, p[:6]])
        w = np.array([1, 2, 3, 4, 3, 2, 1], np.float32)
        w /= w.sum()
        q = np.stack([np.convolve(q[:, i], w, 'same') for i in (0, 1)], 1)[6:-6]
        a = cv2.approxPolyDP(q[:, None].astype(np.float32), 0.75, True)[:, 0]
        if len(a) >= 4:
            garis.append([[round(float(x) / G.shape[1], 5), round(float(y) / G.shape[0], 5)] for x, y in a])
    out.append({'tinggi': t, 'warna': warna, 'garis': garis})
    print(t, len(garis), 'garis', sum(map(len, garis)), 'titik')
json.dump({'lapis': out, 'titik': j['titik']}, open(os.path.join(A, 'lapis.json'), 'w'))
