# Sky Hopper (Rink Rivals) for TI-84 Python
# Left/Right: move   Clear: quit
from random import random, randint
from time import sleep
import ti_draw as d
try:
    from ti_system import get_key as gk
except ImportError:
    from ti_system import wait_key as gk

W, H = 320, 210
LEFT = (2, 24)
RIGHT = (1, 26)
CLEAR = (9, 45)


def color(c):
    d.set_color(c[0], c[1], c[2])


def new_cloud(y):
    r = random()
    kind = 0 if r < .6 else 1 if r < .75 else 2 if r < .9 else 3
    it = 0
    q = random()
    if q < .06:
        it = 1      # spring
    elif q < .09:
        it = 2      # jetpack
    elif q < .12:
        it = 3      # balloon
    elif q < .15:
        it = 4      # shield
    return [randint(0, 80), y, 18, kind, (random() - .5) * 2 if kind == 1 else 0, it]


KCOL = [(255, 255, 255), (120, 200, 255), (200, 150, 100), (210, 210, 210)]
ICOL = [None, (0, 160, 0), (255, 0, 0), (255, 0, 255), (255, 200, 0)]


def game():
    clouds = [[40, 5, 20, 0, 0, 0]] + [new_cloud(12 + 11 * i) for i in range(9)]
    x, y, vy = 50.0, 8.0, 9.45 / 4
    cam, maxh, bonus = 0.0, 0.0, 0
    jet = bal = shield = 0
    while True:
        k = gk()
        if k in CLEAR:
            return None
        if k in LEFT:
            x -= 4
        if k in RIGHT:
            x += 4
        x %= 100
        if jet:
            jet -= 1
            vy = 13 / 4
        else:
            vy -= 1.73 / 16
            if bal:
                bal -= 1
                vy = min(vy, 5.5 / 4)
        if shield:
            shield -= 1
        y += vy
        if vy < 0:
            for c in clouds:
                if c[3] >= 0 and c[0] <= x + 2 and x - 2 <= c[0] + c[2] and y - vy >= c[1] >= y - .5 + vy:
                    if c[3] == 3:
                        c[3] = -1
                        continue
                    y = c[1]
                    vy = 9.45 / 4
                    if c[5] == 1:
                        vy = 15.75 / 4
                    elif c[5] == 2:
                        jet = 22
                    elif c[5] == 3:
                        bal = 30
                    elif c[5] == 4:
                        shield = 80
                    c[5] = 0
                    if c[3] == 2:
                        c[3] = -1
                    break
        for c in clouds:
            if c[3] == 1:
                c[0] += c[4]
                if c[0] < 0 or c[0] > 82:
                    c[4] = -c[4]
        maxh = max(maxh, y)
        if y - cam > 60:
            cam = y - 60
        top = max(c[1] for c in clouds)
        for i in range(len(clouds)):
            if clouds[i][1] < cam - 5:
                top += 11
                clouds[i] = new_cloud(top)
        if y < cam - 10:
            return int(maxh * 4 / 1.05) + bonus
        d.clear()
        color((140, 200, 255))
        d.fill_rect(0, 0, W, H)
        for c in clouds:
            if c[3] < 0:
                continue
            sx = int(c[0] * 3.2)
            sy = int(H - (c[1] - cam) * 2.1)
            color(KCOL[c[3]])
            d.fill_rect(sx, sy, int(c[2] * 3.2), 5)
            if c[5]:
                color(ICOL[c[5]])
                d.fill_rect(sx + 24, sy - 7, 7, 7)
        color((255, 0, 0) if not shield else (255, 200, 0))
        d.fill_rect(int(x * 3.2) - 6, int(H - (y - cam) * 2.1) - 12, 12, 12)
        color((0, 0, 0))
        d.draw_text(4, 16, "SCORE " + str(int(maxh * 4 / 1.05) + bonus))
        d.show_draw()
        sleep(.02)


best = 0
while True:
    d.clear()
    color((0, 0, 0))
    d.draw_text(90, 60, "SKY HOPPER")
    d.draw_text(40, 100, "LEFT/RIGHT MOVE, CLEAR QUIT")
    d.draw_text(40, 130, "BEST " + str(best) + "   ENTER: PLAY")
    d.show_draw()
    k = 0
    while k not in (5, 105) + CLEAR:
        k = gk()
    if k in CLEAR:
        break
    s = game()
    if s is None:
        break
    best = max(best, s)
