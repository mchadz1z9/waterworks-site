# SKY HOPPER (Rink Rivals) - Python version of SKYHOP.8xp
# Same game, same numbers. LEFT/RIGHT: steer  CLEAR: quit  ENTER: play
from random import random, randint
import ti_draw as d
import ti_system as ts

def key():
  try:
    return ts.get_key()
  except AttributeError:
    return ts.wait_key()

LEFT = (2, 24)
RIGHT = (1, 26)
ENTER = (5, 105)
CLEAR = (9, 45)

COL = {10: (0, 0, 255), 11: (255, 0, 0), 12: (0, 0, 0), 13: (255, 0, 255),
       14: (0, 158, 0), 15: (255, 140, 0), 16: (150, 75, 0), 17: (0, 0, 128),
       18: (40, 160, 255), 19: (230, 200, 0), 20: (255, 255, 255),
       21: (200, 200, 200), 23: (128, 128, 128)}
SKINS = [11, 14, 10, 15, 13, 19]
NAMES = ["BOUNCE", "SPROUT", "SPLASH", "EMBER", "ROYAL", "GOLD"]

def sx(x):
  return int(x * 3.2)

def sy(y):
  return int(210 - y * 2.1)

def col(c):
  r, g, b = COL[c]
  d.set_color(r, g, b)

def line(x1, y1, x2, y2, c):
  col(c)
  d.draw_line(sx(x1), sy(y1), sx(x2), sy(y2))

def box(x, y, c):
  col(c)
  d.fill_rect(sx(x) - 2, sy(y) - 2, 5, 5)

def cross(x, y, c):
  col(c)
  d.fill_rect(sx(x) - 3, sy(y), 7, 1)
  d.fill_rect(sx(x), sy(y) - 3, 1, 7)

def text(r, c, s):
  d.set_color(0, 0, 0)
  d.draw_text(int(c * 1.2), int(r * 1.27) + 14, s)

def load_best():
  try:
    return int(ts.recall_value("SKYBEST"))
  except Exception:
    return 0

def save_best(v):
  try:
    ts.store_value("SKYBEST", v)
  except Exception:
    pass

def game(A):
  N = 10
  L1 = [0.0] * N; L2 = [-100.0] * N; L3 = [0.0] * N
  L4 = [0] * N; L5 = [0.0] * N; L6 = [0] * N
  L1[0] = 39; L2[0] = 5; L3[0] = 22
  X = 50.0; Y = 11.0; V = 9.45; U = 0.0; C = 0.0; M = 0.0; O = 0; B = 0
  J = 0; Q = 0; Z = 0; F = 0; R = 0; T = 5.0; D = 0.0; S = 1
  G = H = E = 0.0
  while not R:
    K = key()
    if K in CLEAR:
      return None
    if K in LEFT:
      U = -7
    elif K in RIGHT:
      U = 7
    else:
      U = .6 * U
    X += U
    if X < -3: X = 103
    if X > 103: X = -3
    P = Y
    if J > 0:
      J -= 1; V = 13
    elif Q > 0:
      Q -= 1; V = min(5.5, V + 1.7)
    else:
      V -= 1.73
    Y += V
    if Z > 0: Z -= 1
    for I in range(N):
      W = L4[I]
      if W >= 0:
        if W == 1:
          t = L1[I] + L5[I]
          if t < 1 or t + L3[I] > 99:
            L5[I] = -L5[I]
            t = L1[I] + L5[I]
          L1[I] = t
        if V < 0 and P >= L2[I] and Y <= L2[I] and L1[I] - 2.2 < X < L1[I] + L3[I] + 2.2:
          Y = L2[I]
          V = 9.45
          if L6[I] == 1 and abs(X - L1[I] - L3[I] / 2) < 4.8: V = 15.75
          if W >= 2: L4[I] = -1
        W = L6[I]
        if W >= 2:
          t = L1[I] + L3[I] / 2
          L = L2[I] - C + 3 + (W == 5)
          if abs(X - t) < 3.5 and abs(Y - C + 1.5 - L) < 4:
            L6[I] = 0
            if W == 5: O += 1; B += 25
            if W == 2: J = 22
            if W == 3: Q = 30
            if W == 4: Z = 80
    if F:
      if F == 1:
        G += E
        if G < 3 or G > 97: E = -E
      t = X - G
      W = Y + 1.5 - H
      if abs(t) < 3.5 + 1.5 * (F == 2) and abs(W) < 3.5 + .5 * (F == 2):
        if J > 0 or Z > 0 or (F == 1 and V < 0 and W > 1):
          if J <= 0 and Z <= 0: V = 10.5
          F = 0; B += 150
        else:
          R = 1 + F
    if Y - C < -5: R = 1
    if Y - C > 60:
      C = Y - 30
      S = 1
    if S and not R:
      S = 0
      M = max(M, Y - 11)
      D = min(1, M / 1260)
      for I in range(N):
        if L2[I] < C - 1:
          T = T + 9 + 6.8 * D + randint(-12, 18) / 10
          L2[I] = T
          W = 17.8 - 5.6 * D + randint(-15, 15) / 10
          L3[I] = W
          L1[I] = randint(2, int(97 - W))
          L4[I] = 0; L5[I] = 0; L6[I] = 0
          L = random()
          if L < .12 + .2 * D:
            L4[I] = 1
            L5[I] = randint(11, 22) / 10 * (1 + D) * (2 * randint(0, 1) - 1)
          elif L < .18 + .3 * D:
            L4[I] = 2
          elif L < .21 + .32 * D:
            L4[I] = 3
          if L4[I] == 0:
            L = random()
            if L < .07: L6[I] = 1
            elif L < .085: L6[I] = 2
            elif L < .1: L6[I] = 3
            elif L < .12: L6[I] = 4
            elif random() < .35: L6[I] = 5
          if F == 0 and M > 157 and random() < .05 + .12 * D:
            F = 1 + (random() >= .6)
            G = randint(5, 95)
            H = T + 6
            E = randint(13, 26) / 10 * (2 * randint(0, 1) - 1)
    if F and H < C - 5: F = 0
    # draw frame
    d.clear()
    for I in range(N):
      L = L2[I] - C
      W = L4[I]
      if W >= 0 and 1 <= L <= 88:
        c = 10 + 8 * (W == 1) + 6 * (W == 2) + 11 * (W == 3)
        line(L1[I], L, L1[I] + L3[I], L, c)
        line(L1[I], L - 1, L1[I] + L3[I], L - 1, c)
        t = L1[I] + L3[I] / 2
        W = L6[I]
        if W == 1: cross(t, L + 1, 11)
        if W == 2: cross(t, L + 3, 12)
        if W == 3: box(t, L + 3, 13)
        if W == 4: cross(t, L + 3, 18)
        if W == 5: box(t, L + 4, 15)
    if F:
      L = H - C
      if F == 1:
        line(G - 2, L + 1, G, L, 12); line(G, L, G + 2, L + 1, 12)
      else:
        box(G - 2, L, 23); box(G, L + 1, 23); box(G + 2, L, 23)
    c = 18 if Z > 0 else A
    box(X - .5, Y - C + 1, c); box(X - .5, Y - C + 2.5, c)
    box(X + .6, Y - C + 1, c); box(X + .6, Y - C + 2.5, c)
    text(0, 0, str(int(M / 1.05)) + "M  COINS " + str(O))
    d.paint_buffer()
  M = max(M, Y - 11)
  return R, int(M / 1.05), O, int(M / 1.05) + B

d.use_buffer()
while True:
  best = load_best()
  I = 1 + (best >= 2000) + (best >= 5000) + (best >= 9000) + (best >= 15000) + (best >= 25000)
  d.clear()
  text(4, 10, "SKY HOPPER")
  text(18, 10, "BOUNCE UP THE CLOUDS!")
  text(32, 10, "LEFT/RIGHT: STEER  CLEAR: QUIT")
  text(46, 10, "BLUE: SAFE   LT BLUE: MOVES")
  text(60, 10, "BROWN: CRUMBLES  GRAY: VANISHES")
  text(74, 10, "RED+ SPRING  ORANGE BOX COIN")
  text(88, 10, "BLACK+ JET  PINK BOX BALLOON")
  text(102, 10, "LT BLUE+ SHIELD  STOMP BIRDS")
  text(116, 10, "HERO: " + NAMES[I - 1] + "  BEST: " + str(best))
  text(130, 10, "PRESS ENTER TO HOP!")
  d.paint_buffer()
  K = 0
  while K not in ENTER + CLEAR:
    K = ts.wait_key()
  if K in CLEAR:
    break
  res = game(SKINS[I - 1])
  if res is None:
    break
  R, h, coins, S = res
  if S > best:
    save_best(S)
  text(28, 40, ["", "FELL OUT OF THE SKY!", "KNOCKED OUT BY A BIRD!", "ZAPPED BY A STORM CLOUD!"][R])
  text(42, 40, "HEIGHT: " + str(h) + " M")
  text(56, 40, "COINS: " + str(coins))
  text(70, 40, "SCORE: " + str(S))
  text(84, 40, "BEST: " + str(max(S, best)))
  for t in (2000, 5000, 9000, 15000, 25000):
    if best < t <= S:
      text(98, 40, "NEW HERO UNLOCKED!")
  text(112, 40, "ENTER: AGAIN")
  d.paint_buffer()
  K = 0
  while K not in ENTER + CLEAR:
    K = ts.wait_key()
  if K in CLEAR:
    break
d.clear()
d.paint_buffer()
