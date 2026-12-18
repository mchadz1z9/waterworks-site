#!/usr/bin/env python3
"""Rival Force: Final Level — the long finale. Script + soundtrack build.
usage: PIPER=... MODEL=... python3 tools/rf_final_level.py   ->  rink-rivals/rf/fl.mp3 + fl.json"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rf_build as B
import numpy as np

B.CAST.update({
  'frost':  (77, 1.3, 0.98, ''),
  'tinygk': (50, 1.25, 1.7, ''),
})
B.MOODS.update({
  'festival': ([48, 43, 45, 41], 'maj', 116, 1, 1),
  'sad':      ([45, 41, 48, 43], 'min', 66, 0, 0),
  'lava':     ([45, 44, 45, 41], 'min', 100, 1, 0),
  'ice':      ([50, 45, 47, 43], 'maj', 84, 0, 0),
  'sky':      ([48, 50, 45, 43], 'maj', 100, 1, 1),
})
_old_sfx = B.sfx
def sfx(kind):
    SR, rng = B.SR, B.rng
    if kind == 'roar':
        n = int(1.8 * SR); t = np.arange(n) / SR; f = 70 + 30 * np.sin(2 * np.pi * 3 * t)
        x = B.lp(B.saw(1, n) * 0 + np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 500) * .8 + B.lp(B.noise(n), 700) * 1.2
        return x * B.env(n, .15, .7)
    if kind == 'stomp':
        n = int(1.0 * SR); t = np.arange(n) / SR
        return np.sin(2 * np.pi * (35 + 40 * np.exp(-t * 18)) * t) * np.exp(-t * 4) * 1.1 + B.lp(B.noise(n), 300) * np.exp(-t * 7)
    if kind == 'freeze':
        n = int(1.6 * SR); t = np.arange(n) / SR; out = np.zeros(n)
        for k in range(14):
            f = 1800 + rng.random() * 4000; t0 = rng.random() * 1.0; i = int(t0 * SR); L = n - i
            out[i:] += np.sin(2 * np.pi * f * np.arange(L) / SR) * np.exp(-np.arange(L) / SR * 6) * .12
        return out + (B.noise(n) - B.lp(B.noise(n), 4000)) * .4 * B.env(n, .02, .8)
    if kind == 'restart':
        n = int(4.0 * SR); t = np.arange(n) / SR; out = np.zeros(n)
        for m in (48, 52, 55, 60, 64, 67, 72):
            f = B.NOTE(m); out += (B.saw(f, n) + B.saw(f * 1.004, n)) * .04
        out = B.lp(out, 400 + 5000 * np.clip(t / 1.5, 0, 1)) * B.env(n, 1.2, 1.5)
        return out + np.sin(2 * np.pi * 45 * t) * np.exp(-np.maximum(0, t - 1.3) * 3) * (t > 1.3) * .8
    return _old_sfx(kind)
B.sfx = sfx

B.CAST.update({
  'mayor': (700, 1.45, 1.0, ''),
  'blaze': (90, 1.35, 0.97, ''),
  'echo':  (120, 1.32, 1.0, ''),
})

FL = [
  # ---------- Chapter 1: Game Over ----------
  ('mu','festival'), ('m','c1'), ('s','sting',0.3), ('w',4.6),
  ('m','fest'), ('s','boom',0.2), ('s','boom',1.0), ('w',1.6),
  ('l','mayor',"People of Volt City! One year ago, four heroes saved our Arcade Core. Tonight, we say thank you!",0.8),
  ('l','mia',"Zip! Zip! Can you sign my hoodie?"),
  ('m','sign'), ('s','dash',0), ('w',0.9),
  ('l','zip',"For my number one fan? Obviously."),
  ('l','boulder',"Remember when we were just four strangers in the street?"),
  ('l','spark',"And now there's a parade. With balloons. Shaped like us."),
  ('l','nova',"Don't get used to it. Heroes don't take days off."),
  ('l','zip',"Says the one wearing a cape to a party.",0.6),
  ('mu','villain'), ('m','quake'), ('s','rumble',0), ('s','glitch',0.5), ('w',1.6),
  ('l','mayor',"Everyone, stay calm! Get inside!"),
  ('l','mia',"What... what is that?"),
  ('m','titans'), ('s','stomp',0.2), ('s','stomp',1.1), ('s','stomp',2.0), ('s','glitch',2.3), ('w',3.4),
  ('m','gkReturn'), ('s','glitch',0), ('s','portal',0.2), ('w',2.6),
  ('l','gk',"Hello again, Volt City. Did you miss me?"),
  ('l','gk',"I spent a whole year in the glitch zone. Thinking. Planning. Upgrading."),
  ('l','nova',"Rival Force! Positions!",0.3),
  ('mu','action'), ('m','fight1'), ('s','punch',0.4), ('s','boom',1.1), ('s','dash',1.6), ('s','zap',2.2), ('s','slash',2.9), ('s','boom',3.6), ('s','punch',4.3), ('s','stomp',4.8), ('s','boom',5.3), ('w',6.2),
  ('l','spark',"Nova, those robots are made of pure code. My drones can't hurt them!"),
  ('l','boulder',"Then I'll hit them harder!",0.2),
  ('m','boulderHit'), ('s','punch',0.4), ('s','boom',0.7), ('w',1.9),
  ('l','boulder',"Okay... that... did not work."),
  ('l','gk',"My turn. Let's play a game called... Game Over.",0.3),
  ('m','gameOver'), ('s','glitch',0), ('s','boom',0.9), ('w',1.5),
  ('m','freezeWave'), ('s','freeze',0), ('s','glitch',0.5), ('w',2.2),
  ('l','mia',"Zip! Behind you!",0.2),
  ('m','zipSave'), ('s','dash',0), ('s','freeze',0.6), ('s','glitch',0.8), ('w',3.0),
  ('mu','sad'), ('l','nova',"Zip!",1.0),
  ('l','gk',"One hero down. A whole city frozen. And you three can't stop me."),
  ('l','gk',"Game over, heroes.",0.4),
  ('m','gkLeave'), ('s','portal',0), ('w',3.2),
  ('m','titleCard'), ('s','sting',0), ('w',6.0),
  # ---------- Chapter 2: Respawn ----------
  ('m','c2'), ('w',4.2),
  ('m','later'), ('w',3.6),
  ('l','spark',"Day thirty. The city is still frozen. No sign of the Glitch King. No sign of Zip.",0.6),
  ('m','street2'), ('w',1.0),
  ('l','mia',"Nova? Spark said you'd be here. You come here every day."),
  ('l','nova',"This is where it happened. I was the leader. I should have stopped him."),
  ('l','mia',"Zip didn't save me so you could stand here being sad. She saved me so we could keep going."),
  ('l','nova',"...When did you get so smart?"),
  ('l','mia',"I'm eleven. We know stuff.",0.4),
  ('s','scan',0), ('l','spark',"Nova! Mia! Get to the lab, now! You need to see this!",0.6),
  ('m','lab'), ('w',1.0),
  ('l','boulder',"I should have been faster. I should have been stronger."),
  ('l','nova',"We all should have. But Spark found something. Spark?"),
  ('l','spark',"Maybe. Look at this. When Zip turned into pixels, her signal didn't disappear."),
  ('m','holo'), ('s','scan',0),
  ('l','spark',"It went into the Glitch Realm. The world inside the game."),
  ('l','boulder',"So she's alive?"),
  ('l','spark',"She's alive. And there's more. The Glitch Realm has three levels, and each one hides a Restart Key."),
  ('l','nova',"Three keys. Put them in the Arcade Core, and the whole city restarts."),
  ('l','spark',"And the Glitch King gets deleted. For good."),
  ('l','boulder',"Whatever it takes."),
  ('l','mia',"Then what are we waiting for?"),
  ('l','nova',"Mia, it's too dangerous."),
  ('l','mia',"Zip pushed me out of the way. I'm not sitting this one out."),
  ('l','boulder',"She's got a point. And she's braver than me."),
  ('l','nova',"Okay. We split up. Boulder and Mia take the Lava Level. Spark takes the Ice Level. I'll take the Sky Level."),
  ('l','spark',"Portals are ready. Whatever happens in there..."),
  ('l','nova',"...we come back together. All of us.",0.4),
  ('mu','hero'), ('m','portals'), ('s','portal',0), ('s','powerup',0.5), ('w',3.4),
  # ---------- Chapter 3: Three Levels ----------
  ('mu','lava'), ('m','c3'), ('w',4.2),
  ('m','lava'), ('w',1.0),
  ('l','boulder',"Lava. Of course it's lava."),
  ('l','mia',"You're made of rock. You'll be fine!",0.4),
  ('m','golem'), ('s','rumble',0), ('s','roar',0.7), ('s','stomp',1.8), ('w',3.2),
  ('l','mia',"That is a really big rock monster."),
  ('l','boulder',"Hey! I'm the big rock monster around here!",0.2),
  ('m','golemFight'), ('s','punch',0.3), ('s','roar',0.9), ('s','boom',1.6), ('s','punch',2.4), ('s','boom',3.1), ('w',4.2),
  ('l','boulder',"He's too strong! I can't hold him!"),
  ('l','mia',"Boulder, look! The key is on his back! Keep him busy!",0.2),
  ('m','miaClimb'), ('s','whoosh',0), ('s','whoosh',0.9), ('w',2.8),
  ('l','mia',"Got it!",0.2),
  ('m','golemFall'), ('s','roar',0), ('s','boom',0.8), ('s','rumble',0.8), ('s','powerup',1.6), ('w',3.0),
  ('l','boulder',"Mia... you just beat a lava monster."),
  ('l','mia',"We beat a lava monster. Key number one!",0.6),
  ('mu','ice'), ('m','ice'), ('s','freeze',0), ('w',3.0),
  ('l','spark',"Brr. Ice Level. Note to self: next time, bring a jacket.",0.3),
  ('m','iceTrap'), ('s','freeze',0), ('w',1.6),
  ('l','frost',"Hey! You! Up here! Get me out of this cage!"),
  ('l','spark',"Who are you?"),
  ('l','frost',"Name's Frost. The Glitch King trapped me in here years ago. Me, and two other heroes. Blaze and Echo."),
  ('l','spark',"Hold still. Drones, laser cut!",0.2),
  ('m','cageBreak'), ('s','zap',0), ('s','zap',0.3), ('s','boom',0.8), ('w',2.2),
  ('l','frost',"Free! Okay, I owe you one. The key is at the top of the ice tower. Follow me!",0.2),
  ('m','iceClimb'), ('s','freeze',0), ('s','whoosh',0.6), ('s','freeze',1.3), ('s','powerup',2.6), ('w',3.6),
  ('l','spark',"Key number two! Frost, can you find Blaze and Echo?"),
  ('l','frost',"Give me an hour. When you need us, we'll be there.",0.6),
  ('mu','sky'), ('m','sky'), ('s','whoosh',0), ('w',3.2),
  ('l','nova',"The Sky Level. And no floor. Wonderful.",0.3),
  ('m','skyRun'), ('s','whoosh',0), ('s','whoosh',1.3), ('w',3.0),
  ('l','nova',"Zip? Zip, can you hear me?"),
  ('m','zipFound'), ('s','glitch',0), ('w',1.0),
  ('l','zip',"N-Nova? Is that... you? Everything is... so... laggy...",0.5,'stutter'),
  ('l','nova',"Hold on. I've got the last key. Let's see if it can do two things at once.",0.2),
  ('m','zipRestore'), ('s','restart',0), ('s','powerup',0.6), ('w',3.6),
  ('l','zip',"Whoa. Okay. I'm back. I'm back! Did I miss anything?"),
  ('l','nova',"A month. You missed a whole month. I'm really glad you're back."),
  ('l','zip',"Aww. Are you crying? Under the helmet? You're totally crying."),
  ('l','nova',"Come on. We have a city to restart.",0.6),
  # ---------- Chapter 4: Final Level ----------
  ('mu','villain'), ('m','c4'), ('w',4.2),
  ('m','frozenCity'), ('w',1.4),
  ('l','gk',"Well, well. The heroes came back. Four tired heroes and a kid."),
  ('l','nova',"It's over. We have all three keys."),
  ('l','gk',"Keys only work if you reach the Core. And the Core is mine.",0.3),
  ('m','bigArmy'), ('s','stomp',0), ('s','glitch',0.3), ('s','stomp',1.0), ('s','stomp',2.0), ('w',3.0),
  ('l','boulder',"Uh... that's a lot of robots."),
  ('l','gk',"Ten thousand of them. And there are only five of you.",0.8),
  ('mu','hero'), ('l','frost',"Six!",0.1),
  ('m','arrive'), ('s','portal',0), ('s','freeze',0.4), ('w',1.6),
  ('l','blaze',"Seven!",0.1),
  ('s','portal',0), ('s','boom',0.3), ('w',1.0),
  ('l','echo',"Eight. And we're loud.",0.1),
  ('s','portal',0), ('s','boom',0.4), ('w',1.4),
  ('l','frost',"Told you. When you need us, we'll be there."),
  ('l','blaze',"The Glitch King locked me away for three years. I've been waiting for this day."),
  ('l','zip',"Okay. That is the coolest thing I've ever seen."),
  ('mu','action2'), ('l','nova',"Rival Force... and friends... let's finish this!",0.2),
  ('m','battle1'), ('s','dash',0.2), ('s','punch',0.8), ('s','freeze',1.4), ('s','boom',2.0), ('s','zap',2.6), ('s','slash',3.2), ('s','boom',3.9), ('s','punch',4.5), ('s','freeze',5.2), ('s','boom',5.9), ('s','dash',6.5), ('s','boom',7.2), ('w',8.0),
  ('l','blaze',"Fire coming through!",0.1),
  ('m','fireBlast'), ('s','boom',0.2), ('s','boom',0.9), ('w',1.8),
  ('l','echo',"Cover your ears!",0.1),
  ('m','sonic'), ('s','boom',0), ('s','rumble',0.2), ('w',2.0),
  ('l','spark',"Drones! Everything you've got!"),
  ('m','battle2'), ('s','zap',0.1), ('s','zap',0.5), ('s','zap',0.9), ('s','boom',1.5), ('s','boom',2.4), ('s','stomp',3.2), ('w',4.2),
  ('l','boulder',"I've got the big one! Go!"),
  ('m','titanHold'), ('s','stomp',0), ('s','punch',0.7), ('s','stomp',1.5), ('w',2.8),
  ('l','gk',"Enough!",0.2),
  ('m','gkBlast'), ('s','boom',0), ('s','glitch',0.2), ('s','boom',0.6), ('w',2.8),
  ('mu','sad'), ('l','nova',"I can't... get up..."),
  ('l','gk',"You see? No matter how many times you try. Game. Over.",0.9),
  ('l','zip',"Hey, Glitch King. You forgot one thing."),
  ('l','gk',"And what is that?"),
  ('l','zip',"I'm fast. Really fast.",0.2),
  ('mu','hero'), ('m','zipKeys'), ('s','dash',0), ('s','dash',0.45), ('s','dash',0.9), ('s','powerup',1.3), ('w',2.3),
  ('l','zip',"Nova! Catch!",0.2),
  ('m','novaRise'), ('s','powerup',0), ('s','slash',0.7), ('w',2.5),
  ('l','nova',"Everyone, hold him back! I'm going for the Core!",0.2),
  ('m','together'), ('s','freeze',0.2), ('s','boom',0.8), ('s','zap',1.2), ('s','punch',1.6), ('s','boom',2.2), ('w',3.4),
  ('l','mia',"Drones, follow me! Go, go, go!",0.2),
  ('m','novaClimb'), ('s','whoosh',0), ('s','whoosh',1.2), ('w',3.0),
  ('l','gk',"No! Stop! You can't!"),
  ('l','nova',"Restart.",0.2),
  ('mu','triumph'), ('m','restart'), ('s','restart',0), ('s','boom',1.4), ('w',4.2),
  ('m','gkDeleted'), ('s','glitch',0), ('w',1.0),
  ('l','gk',"No, no, no, no... I'm... being... deleted...",0.3,'stutter'),
  ('m','gkTiny'), ('s','glitch',0), ('w',2.0),
  ('l','spark',"Look at that. He's just a tiny little bug now."),
  ('l','boulder',"A harmless one."),
  ('l','mia',"Can we keep him in a jar?"),
  ('l','nova',"Let's call that... a maybe.",0.6),
  ('mu','calm'), ('m','celebrate'), ('w',2.0),
  ('l','mayor',"Volt City! Give it up for the bravest heroes in the world!",0.6),
  ('l','nova',"Mia. You were brave when it counted the most. This star is yours now."),
  ('l','mia',"A real Rival Force star? For me?"),
  ('l','zip',"Welcome to the team, kid."),
  ('l','boulder',"So... Rival Force has nine members now?"),
  ('l','echo',"Nine! I like that number!"),
  ('l','nova',"Every city has its heroes. And every hero needs a team."),
  ('l','zip',"Rival Force forever!",0.6),
  ('mu','theme'), ('m','title'), ('s','boom',0), ('s','sting',0.1), ('w',7.0),
  ('m','credits'), ('w',16.0),
  ('mu','eerie'), ('m','post'), ('w',3.0),
  ('l','tinygk',"Psst. Hey. Kid. Can I have... a snack?",0.6),
  ('l','mia',"No.",0.4),
  ('w',2.4), ('m','end'), ('w',1.2),
]

if __name__ == '__main__':
    B.build(FL, 'fl')
