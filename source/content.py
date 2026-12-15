# Spelling Hive curriculum source. Run: python content.py  -> content.json
import json, re, sys, os

# word/emoji tokens; emoji optional
LEVELS = [
 dict(id="a", label="a", title="Short a", kind="cvc", lesson="vowels", words="""
  cat/🐱 hat/🎩 bat/🦇 rat/🐀 mat map/🗺️ cap/🧢 nap/😴 bag/👜 tag/🏷️ van/🚐 pan/🍳 can/🥫 fan/🪭 jam/🍓 ham/🍖 dad/👨 sad/😢 mad/😠"""),
 dict(id="i", label="i", title="Short i", kind="cvc", words="""
  pig/🐷 big dig/⛏️ wig pin/📌 bin/🗑️ fin/🦈 win/🏆 lip/👄 zip/🤐 tip dip hip sit/🪑 hit lid bib rib six/6️⃣ mix/🥣 fix/🔧 him"""),
 dict(id="o", label="o", title="Short o", kind="cvc", words="""
  dog/🐶 log/🪵 fog/🌫️ jog/🏃 hog/🐗 hot/🔥 pot/🍲 dot/⚫ got not/🚫 lot box/📦 fox/🦊 mop/🧹 top/🔝 hop/🐇 pop/🎈 mom/👩 job/💼 rod/🎣 nod"""),
 dict(id="u", label="u", title="Short u", kind="cvc", words="""
  sun/☀️ run/🏃 fun/🎉 bun/🍔 bus/🚌 cup/🥤 pup/🐶 bug/🐛 rug mug/☕ hug/🤗 jug dug tub/🛁 sub rub nut/🥜 hut/🛖 mud bud/🌱 gum/🍬 hum/🎵 up/⬆️"""),
 dict(id="e", label="e", title="Short e", kind="cvc", words="""
  bed/🛏️ red/🔴 fed hen/🐔 pen/🖊️ ten/🔟 men/👬 den net/🥅 wet/💦 jet/✈️ pet/🐹 vet/🩺 get let set met leg/🦵 beg/🙏 peg web/🕸️ yes/✅ hem yet"""),
 dict(id="mix", label="a e|i o u", title="Mixed short vowels", kind="cvc", words="""
  bit but bet bad/👎 bid pat pit/🕳️ tap/🚰 tan tin/🥫 rag rig lap sip/🥤 sap dim dam/🦫 hid/🙈 had wag/🐕 fat fit/💪 sat gap"""),
 dict(id="ck1", label="c k", title="c or k", kind="cvc", lesson="c-k", words="""
  kid/🧒 kit/🧰 keg/🛢️ kin/👪 cub/🐻 cod/🐟 cop/👮 cot cob/🌽 cab/🚕 cut/✂️ cog/⚙️"""),
 dict(id="ck2", label="ck", title="-ck endings", kind="ck", lesson="ck", teams=["ck"], words="""
  duck/🦆 luck/🍀 tuck puck/🏒 sock/🧦 rock/🪨 lock/🔒 dock/⚓ back/🔙 pack/🎒 sack/💰 tack/📌 rack kick/⚽ sick/🤒 pick/⛏️ lick/👅 tick neck/🦒 deck/🃏 peck/🐦"""),
 dict(id="dbl", label="ll ss", title="Doubles: ff ll ss zz", kind="dbl", lesson="doubles", teams=["ff","ll","ss","zz"], words="""
  bell/🔔 tell/🗣️ sell yell/📢 well hill/⛰️ fill will pill/💊 doll/🪆 gull/🕊️ off/📴 puff/💨 huff cuff miss kiss/💋 hiss/🐍 mess boss toss buzz/🐝 fizz/🥤 fuzz jazz/🎷"""),
 dict(id="sh", label="sh", title="sh", kind="dig", lesson="digraphs", teams=["sh","ch"], words="""
  ship/🚢 shop/🛒 shed/🛖 shut/🚪 shin/🦵 shot/💉 shell/🐚 fish/🐟 dish/🍽️ wish/🌠 rush/💨 hush/🤫 cash/💵 mash/🥔 dash/💨 rash mesh"""),
 dict(id="ch", label="ch", title="ch", kind="dig", teams=["ch","sh"], words="""
  chip/🍟 chin chop/🪓 chat/💬 chess/♟️ chill/🥶 check/✅ chick/🐥 chug/🚂 chum much rich/🤑 such"""),
 dict(id="th", label="th", title="th and wh", kind="dig", teams=["th","wh","sh","ch"], words="""
  thin thick thud this/👇 that/👉 then them bath/🛁 math/➕ path/🛤️ moth/🦋 with when/⏰ whip which/❓"""),
 dict(id="bl1", label="st fr", title="Starting blends", kind="blend", lesson="blends", words="""
  stop/🛑 step/🪜 spin/🌀 spot snap/🫰 swim/🏊 sled/🛷 slip slug/🐌 skip/⏭️ flag/🚩 flip/🤸 flat frog/🐸 clap/👏 club/♣️ clip/📎 crab/🦀 crib drum/🥁 drip/💧 drop/💧 trip/🧳 trap/🪤 twin/👯 grin/😁 grab/🫳 glad/😊 plug/🔌 plum plan/📋 plus/➕"""),
 dict(id="bl2", label="tr ck", title="Blends with ck, sh, ll, ss", kind="blend", teams=["ck","sh","ll","ss","ff"], words="""
  truck/🚚 block/🧱 black/⚫ brick/🧱 brush/🖌️ crash/💥 fresh smell/👃 spill still stick/🪵 snack/🍿 clock/🕐 dress/👗 grass/🌱 cross/❌ sniff/👃 cliff/🏔️ fluff flash/⚡ trash/🗑️ crush glass/🥛 press drill/🪛 grill skull/💀 spell/🔤 stuff stiff"""),
 dict(id="eb1", label="mp nd", title="Ending blends: mp nd nt nch", kind="blend", teams=["ch"], words="""
  jump/🦘 bump pump/⛽ lamp/💡 camp/🏕️ ramp hand/✋ sand/🏖️ land/🏝️ band/🎸 bend send/📤 mend/🧵 pond/🦆 tent/⛺ went hunt/🏹 mint/🌿 lunch/🥪 bench/🪑 pinch/🤏 punch/🥊 inch/📏"""),
 dict(id="eb2", label="st lk", title="Ending blends: st sk lt ft", kind="blend", teams=["sh"], words="""
  nest/🪺 best/🥇 rest/😌 west vest/🦺 test/📝 fist/✊ list/📋 dust must just fast/⚡ last lost milk/🥛 belt melt/🫠 felt help/🆘 gift/🎁 lift/🏋️ left/⬅️ soft/🧸 desk mask/😷 ask/🙋 kept next/➡️ elf/🧝 shelf/📚"""),
 dict(id="ng", label="ng nk", title="-ng and -nk", kind="ng", lesson="ng", teams=["ng","th"], words="""
  ring/💍 sing/🎤 king/🤴 wing/🪽 thing bring swing sting/🐝 song/🎵 long/📏 strong/💪 hang bang/💥 sang rang/🔔 lung/🫁 hung sung pink/🩷 sink/🚰 wink/😉 link/🔗 think/🤔 drink/🥤 bank/🏦 tank thank/🙏 honk/📯 junk bunk/🛏️ skunk/🦨 trunk/🐘"""),
 dict(id="ae", label="a_e", title="Magic e: a_e", kind="magic", lesson="magic-e", teams=["sh","ch","wh"], words="""
  cake/🎂 bake/🧑‍🍳 make/🛠️ take wake/⏰ rake lake/🏞️ snake/🐍 shake/🫨 game/🎮 name/📛 same/🟰 came gate/🚪 late date/📅 plate/🍽️ skate/⛸️ tape/📼 cape/🦸 grape/🍇 shape/🔷 wave/🌊 cave gave save/💾 brave/🦁 made shade/⛱️ safe/🔐 whale/🐋 plane/✈️ cane/🦯 mane/🦁 vase/🏺 chase/🏃"""),
 dict(id="ie", label="i_e", title="Magic e: i_e", kind="magic", teams=["sh","wh"], words="""
  bike/🚲 like/👍 hike/🥾 kite/🪁 bite white/⚪ time/⏰ lime/🍋 dime/🪙 five/5️⃣ dive/🤿 drive/🚗 hive/🐝 nine/9️⃣ line/➖ fine/👌 mine/⛏️ pine/🌲 shine/✨ vine/🌿 hide/🙈 ride/🎠 side wide/↔️ slide/🛝 pipe ripe/🍌 wipe/🧽 mile smile/😄 pile size/📐 prize/🏆 life"""),
 dict(id="oe", label="o_e u_e", title="Magic e: o_e and u_e", kind="magic", teams=["th"], words="""
  home/🏡 bone/🦴 cone/🍦 stone/🪨 rope/🪢 hope/🤞 nose/👃 rose/🌹 hose those/👉 hole/🕳️ pole mole note/📝 vote/🗳️ joke/😂 woke smoke/💨 broke/💔 poke/👉 robe/🥋 globe/🌍 rode/🏇 drove/🚗 stove/🍳 froze/🥶 cube/🧊 cute/🥰 mule/🫏 tube/🧪 rule/📏 tune/🎵 flute/🪈 mute/🔇 rude/😤"""),
 dict(id="ee", label="ee", title="ee", kind="team", lesson="ee-ea", teams=["ee","ea"], words="""
  bee/🐝 see/👀 tree/🌳 free/🆓 three/3️⃣ feet/👣 meet/🤝 sheep/🐑 sleep/😴 keep deep/🤿 jeep/🚙 week/📅 seed/🌱 feed/🍼 need green/🟢 queen/👸 teeth/🦷 sweet/🍬 wheel/🛞 feel peel/🍌 heel/👠"""),
 dict(id="ea", label="ea", title="ea", kind="team", teams=["ea","ee"], words="""
  eat/🍽️ sea/🌊 tea/🍵 pea/🫛 leaf/🍃 bean/🫘 team/⚽ seat/💺 meat/🥩 heat/🔥 beach/🏖️ peach/🍑 teach/🧑‍🏫 reach beak/🐦 speak/🗣️ clean/🧼 dream/💭 cream/🍦 steam/♨️ mean/😠 seal/🦭 meal/🍱 east/➡️"""),
 dict(id="ai", label="ai ay", title="ai and ay", kind="team", lesson="ai-ay", teams=["ai","ay"], words="""
  rain/🌧️ train/🚂 brain/🧠 chain/⛓️ pain/🤕 paint/🎨 tail mail/📬 nail/💅 snail/🐌 sail/⛵ wait/⏳ paid/💵 braid drain day/🌞 play/🛝 say/🗣️ way hay/🌾 stay tray may pay/💳 clay/🏺 gray/🩶 spray/🧴"""),
 dict(id="oa", label="oa ow", title="oa and ow", kind="team", lesson="oa-ow", teams=["oa","ow"], words="""
  boat/🚤 coat/🧥 goat/🐐 road/🛣️ toad/🐸 soap/🧼 loaf/🍞 toast/🍞 coach/🚌 roast/🍗 float/🛟 foam/🫧 soak load goal/🥅 snow/❄️ grow/🌱 low/⬇️ row/🚣 show/🎭 slow/🐢 blow/🌬️ crow/🐦 glow/✨ throw/🤾 mow yellow/🟡 window/🪟 pillow"""),
 dict(id="ar", label="ar or", title="ar and or", kind="rc", lesson="ar-or", teams=["ar","or"], words="""
  car/🚗 star/⭐ far jar/🫙 farm/🚜 arm/💪 park/🏞️ dark/🌑 bark/🐕 shark/🦈 barn yarn/🧶 cart/🛒 art/🖼️ start/🏁 hard card/🃏 yard scarf/🧣 fork/🍴 corn/🌽 horn/📯 born/👶 torn storm/⛈️ short sport/⚽ fort/🏰 north/🧭 porch torch/🔦 cord cork thorn"""),
 dict(id="er", label="er ir ur", title="er, ir and ur", kind="rc", lesson="er-ir-ur", teams=["er","ir","ur"], words="""
  her/👧 fern/🌿 herd/🐄 perch river/🏞️ never/🚫 under/⬇️ winter/☃️ sister/👧 finger/☝️ silver/🥈 number/🔢 bird/🐦 girl/👧 shirt/👕 dirt first/🥇 third/🥉 stir/🥄 skirt chirp/🐤 swirl/🌀 twirl/💃 turn/↩️ burn/🔥 hurt/🤕 fur surf/🏄 curl/➰ church/⛪ nurse/🧑‍⚕️ purse/👛 burst/💥 burger/🍔"""),
 dict(id="oo", label="oo", title="oo", kind="team", lesson="oo", teams=["oo","ou"], words="""
  moon/🌙 food/🍲 zoo/🦁 boot/🥾 spoon/🥄 pool/🏊 roof/🏠 broom/🧹 room/🛋️ tooth/🦷 cool/😎 tool/🔧 soon zoom/🔍 hoop/🏀 scoop/🍨 goose/🪿 moose/🫎 boo/👻 book/📖 look/👀 cook/🧑‍🍳 hook/🪝 took foot/🦶 good/👍 wood/🪵 hood stood/🧍 shook wool/🐑"""),
 dict(id="ou", label="ou ow", title="ou and ow", kind="team", lesson="ou-ow", teams=["ou","ow"], words="""
  out loud/🔊 cloud/☁️ house/🏠 mouse/🐭 round/⭕ sound/🔉 found/🔎 ground mouth/👄 south shout/📣 count/🔢 couch/🛋️ proud cow/🐄 how now wow/🤩 down/⬇️ town/🏘️ brown/🟤 crown/👑 clown/🤡 owl/🦉 howl/🐺 growl/🐻 flower/🌸 shower/🚿"""),
 dict(id="oi", label="oi oy", title="oi and oy", kind="team", lesson="oi-oy", teams=["oi","oy"], words="""
  coin/🪙 oil/🛢️ boil/♨️ soil/🌱 point/👉 join foil coil/➰ spoil noise/📢 boy/👦 toy/🧸 joy/😄 enjoy/😊 cowboy/🤠 soy"""),
]

# multi-letter graphemes become available (for segmentation) from the level that introduces them
INTRO = {"ck":"ck2","ff":"dbl","ll":"dbl","ss":"dbl","zz":"dbl","sh":"sh","ch":"ch","th":"th","wh":"th","ng":"ng","qu":"ee",
         "ee":"ee","ea":"ea","ai":"ai","ay":"ai","oa":"oa","ow":"oa","ar":"ar","or":"ar","er":"er","ir":"er","ur":"er",
         "oo":"oo","ou":"ou","oi":"oi","oy":"oi"}
SEG_OVERRIDE = {"finger":"f-i-n-g-er", "think":"th-i-n-k", "thank":"th-a-n-k", "pink":"p-i-n-k", "sink":"s-i-n-k","wink":"w-i-n-k","link":"l-i-n-k",
                "drink":"d-r-i-n-k","bank":"b-a-n-k","tank":"t-a-n-k","honk":"h-o-n-k","junk":"j-u-n-k","bunk":"b-u-n-k","skunk":"s-k-u-n-k","trunk":"t-r-u-n-k",
                "enjoy":"e-n-j-oy"}
SHORT_OO = set("book look cook hook took foot good wood hood stood shook wool".split())
LONG_U_YOO = set("cube cute mule mute".split())

def segment(word, lvl_idx, order):
    if word in SEG_OVERRIDE: return SEG_OVERRIDE[word].split("-")
    allowed = [g for g, lv in INTRO.items() if order[lv] <= lvl_idx]
    out, i = [], 0
    while i < len(word):
        for n in (2,):
            g = word[i:i+n]
            if len(g) == n and g in allowed:
                out.append(g); i += n; break
        else:
            out.append(word[i]); i += 1
    return out

CONS_KEY = dict(b="b", c="k", d="d", f="f", g="g", h="h", j="j", k="k", l="l", m="m", n="n", p="p", r="r", s="s", t="t", v="v", w="w", x="ks", y="y", z="z",
                qu="kw", ck="k", ff="f", ll="l", ss="s", zz="z", sh="sh", ch="ch", th="th", wh="w", ng="ng",
                ee="ee", ea="ee", ai="ay", ay="ay", oa="oh", ar="ar", ir="er", ur="er", er="er", ou="ow", oi="oy", oy="oy")
CONS_KEY["or"] = "or"
SHORT = dict(a="a", e="e", i="i", o="o", u="u")
LONG = dict(a="ay", e="ee", i="ie", o="oh", u="oo")

def sound_keys(word, graphs, lvl):
    keys = []
    magic = lvl["kind"] == "magic"
    for idx, g in enumerate(graphs):
        last = idx == len(graphs) - 1
        if g in "aeiou" and len(g) == 1:
            if g == "e" and last and len(graphs) > 2 and (magic or word in ("horse","nurse","purse","goose","moose","noise","house","mouse")):
                keys.append(""); continue
            if magic and idx == len(graphs) - 3:
                keys.append("yoo" if (g == "u" and word in LONG_U_YOO) else LONG[g]); continue
            keys.append(SHORT[g])
        elif g == "ow": keys.append("oh" if lvl["id"] == "oa" else "ow")
        elif g == "oo": keys.append("uu" if word in SHORT_OO else "oo")
        elif g == "y": keys.append("y")
        else: keys.append(CONS_KEY[g])
    return keys

L = lambda s: "{" + s + "}"
LESSONS = {
 "vowels": dict(title="The golden vowels", steps=[
  dict(say="These five letters are the vowels. {A}, {E}, {I}, {O}, {U}. In our hive, the vowels are golden, like honey.", show=["a e i o u"]),
  dict(say="Every word needs a vowel. Look. Cat has {A} in the middle.", show=["=c-[a]-t :🐱"]),
  dict(say="Which one of these is a vowel?", choices=["m","o","t"], ans=1, after="Yes! {O} is a vowel."),
  dict(say="Tap the vowel in the word sun.", show=["=s-u-n :☀️"], choices=["s","u","n"], ans=1, after="That's it! {U} is the vowel in sun."),
  dict(say="When you spell, listen for the vowel hiding in the middle."),
 ]),
 "c-k": dict(title="c or k?", steps=[
  dict(say="{C} and {K} can make the very same sound. So how do we pick?", show=["c k"]),
  dict(say="{K} goes in front of {E} and {I}. Like kit, and keg.", show=["k ~+ e i", "=[k]-i-t :🧰 =[k]-e-g"]),
  dict(say="{C} goes in front of {A}, {O}, and {U}. Like cat, cot, and cup.", show=["c ~+ a o u", "=[c]-a-t :🐱 =[c]-u-p :🥤"]),
  dict(say="Which letter starts the word kid?", show=["? =i-d :🧒"], choices=["c","k"], ans=1, after="Yes! {K} goes before {I}."),
  dict(say="Which letter starts the word cup?", show=["? =u-p :🥤"], choices=["c","k"], ans=0, after="Yes! {C} goes before {U}."),
  dict(say="Which letter starts the word cat?", show=["? =a-t :🐱"], choices=["k","c"], ans=1, after="You got it. {C} goes before {A}."),
  dict(say="Remember. {K} before {E} and {I}. {C} before {A}, {O}, and {U}.", show=["k ~+ e i", "c ~+ a o u"]),
 ]),
 "ck": dict(title="-ck at the end", steps=[
  dict(say="At the end of a short word, right after a short vowel, we use {C} and {K} together. Two letters, one sound.", show=["ck", "=d-u-[ck] :🦆"]),
  dict(say="Duck. Sock. Rock. They all end with {C} {K}.", show=["=d-u-[ck] :🦆", "=s-o-[ck] :🧦", "=r-o-[ck] :🪨"]),
  dict(say="How does the word lock end?", show=["=l-o ? :🔒"], choices=["k","ck","c"], ans=1, after="Yes! Lock ends with {C} {K}."),
  dict(say="How does the word neck end?", show=["=n-e ? :🦒"], choices=["ck","c"], ans=0, after="Right! Neck ends with {C} {K}."),
  dict(say="A short vowel, and then that sound at the end? Use {C} {K}.", show=["ck"]),
 ]),
 "doubles": dict(title="Twin letters", steps=[
  dict(say="Some letters bring a twin to the end of a short word. {F}, {L}, {S}, and {Z}.", show=["ff ll ss zz"]),
  dict(say="Bell ends with two {Ls}. Kiss ends with two {Ss}.", show=["=b-e-[ll] :🔔", "=k-i-[ss] :💋"]),
  dict(say="Puff ends with two {Fs}. Buzz ends with two {Zs}.", show=["=p-u-[ff] :💨", "=b-u-[zz] :🐝"]),
  dict(say="How does the word hill end?", show=["=h-i ? :⛰️"], choices=["l","ll"], ans=1, after="Yes! Hill has twin {Ls}."),
  dict(say="How does the word miss end?", show=["=m-i ?"], choices=["ss","s"], ans=0, after="Yes! Miss has twin {Ss}."),
  dict(say="How does the word buzz end?", show=["=b-u ? :🐝"], choices=["z","zz"], ans=1, after="Yes! Buzz has twin {Zs}."),
  dict(say="A short word, a short vowel, and then {F}, {L}, {S}, or {Z}? Bring the twin!", show=["ff ll ss zz"]),
 ]),
 "digraphs": dict(title="Letters that hold hands", steps=[
  dict(say="Sometimes two letters hold hands, and make one brand new sound.", show=["s ~+ h ~→ sh"]),
  dict(say="{S} and {H} together start the word ship.", show=["=[sh]-i-p :🚢"]),
  dict(say="{C} and {H} together start the word chip.", show=["=[ch]-i-p :🍟"]),
  dict(say="{T} and {H} together start the word thin.", show=["=[th]-i-n"]),
  dict(say="Which pair starts the word shop?", show=["? =o-p :🛒"], choices=["ch","sh","th"], ans=1, after="Yes! {S} {H} starts shop."),
  dict(say="Which pair starts the word chin?", show=["? =i-n"], choices=["sh","th","ch"], ans=2, after="Yes! {C} {H} starts chin."),
  dict(say="Which pair ends the word bath?", show=["=b-a ? :🛁"], choices=["th","sh","ch"], ans=0, after="Yes! {T} {H} ends bath."),
 ]),
 "blends": dict(title="Two sounds side by side", steps=[
  dict(say="Some words start with two consonants, side by side. You can hear both of them.", show=["=[s]-[t]-o-p :🛑"]),
  dict(say="Stop starts with {S}, then {T}. Frog starts with {F}, then {R}.", show=["=[s]-[t]-o-p :🛑", "=[f]-[r]-o-g :🐸"]),
  dict(say="Say the word slowly, and catch every sound. The turtle button can help you.", show=[":🐢"]),
  dict(say="What are the first two letters of the word flag?", show=["? =a-g :🚩"], choices=["fl","fr","f"], ans=0, after="Yes! Flag starts with {F}, {L}."),
  dict(say="What are the first two letters of the word drum?", show=["? =u-m :🥁"], choices=["d","dr","tr"], ans=1, after="Yes! Drum starts with {D}, {R}."),
  dict(say="What are the last two letters of the word jump?", show=["=j-u ? :🦘"], choices=["m","p","mp"], ans=2, after="Yes! Jump ends with {M}, {P}."),
 ]),
 "ng": dict(title="-ng and -nk", steps=[
  dict(say="{N} and {G} together make the sound at the end of ring, and song.", show=["=r-i-[ng] :💍", "=s-o-[ng] :🎵"]),
  dict(say="When you hear a {K} sound right after it, like in pink, and bank, we write {N}, then {K}.", show=["=p-i-[n]-[k] :🩷", "=b-a-[n]-[k] :🏦"]),
  dict(say="How does the word king end?", show=["=k-i ? :🤴"], choices=["n","ng","nk"], ans=1, after="Yes! King ends with {N} {G}."),
  dict(say="How does the word sink end?", show=["=s-i ? :🚰"], choices=["nk","ng"], ans=0, after="Yes! Sink ends with {N} {K}."),
  dict(say="How does the word song end?", show=["=s-o ? :🎵"], choices=["ng","nk"], ans=0, after="Yes! Song ends with {N} {G}."),
 ]),
 "magic-e": dict(title="Magic e", steps=[
  dict(say="This is magic {E}. It sits at the end of a word, and stays very quiet.", show=["*e"]),
  dict(say="But it does something amazing. It makes the vowel say its own name.", show=["=c-a-p :🧢 ~→ =c-[a]-p-*e :🦸"]),
  dict(say="Cap. Add magic {E}. Cape! Kit. Add magic {E}. Kite!", show=["=c-a-p ~→ =c-[a]-p-*e :🦸", "=k-i-t ~→ =k-[i]-t-*e :🪁"]),
  dict(say="I want to spell the word tape. Which one is right?", show=[":📼"], choices=["tap","tape"], ans=1, after="Yes! Tape needs magic {E}."),
  dict(say="I want to spell the word hid. Which one is right?", show=[":🙈"], choices=["hid","hide"], ans=0, after="Yes! Hid has no magic {E}. The {I} stays short."),
  dict(say="I want to spell the word cake. Which one is right?", show=[":🎂"], choices=["cake","cak"], ans=0, after="Yes! Cake needs magic {E}."),
  dict(say="Listen for the vowel. If it says its name, magic {E} may be hiding at the end.", show=["*e"]),
 ]),
 "ee-ea": dict(title="ee and ea", steps=[
  dict(say="The long {E} sound, like in feet, is often spelled with two letters.", show=["ee ea"]),
  dict(say="Double {E}. Like in bee, tree, and feet.", show=["=b-[ee] :🐝", "=t-r-[ee] :🌳"]),
  dict(say="Or {E} {A}. Like in sea, leaf, and eat.", show=["=s-[ea] :🌊", "=l-[ea]-f :🍃"]),
  dict(say="There is no trick for choosing. We learn each word, one at a time. The pictures will help you remember.", show=["ee ea"]),
  dict(say="The buzzing bee is spelled with which one?", show=["=b ? :🐝"], choices=["ea","ee"], ans=1, after="Yes! Bee has double {E}."),
  dict(say="Leaf is spelled with which one?", show=["=l ? =f :🍃"], choices=["ea","ee"], ans=0, after="Yes! Leaf has {E} {A}."),
 ]),
 "ai-ay": dict(title="ai and ay", steps=[
  dict(say="The long {A} sound has two favorite spellings. {A} {I}, and {A} {Y}.", show=["ai ay"]),
  dict(say="{A} {I} goes in the middle of a word. Like rain, and tail.", show=["=r-[ai]-n :🌧️", "=t-[ai]-l"]),
  dict(say="{A} {Y} goes at the very end. Like day, and play.", show=["=d-[ay] :🌞", "=p-l-[ay] :🛝"]),
  dict(say="Which one goes in the middle of train?", show=["=t-r ? =n :🚂"], choices=["ay","ai"], ans=1, after="Yes! In the middle, we use {A} {I}."),
  dict(say="Which one goes at the end of stay?", show=["=s-t ?"], choices=["ay","ai"], ans=0, after="Yes! At the end, we use {A} {Y}."),
  dict(say="In the middle? {A} {I}. At the end? {A} {Y}.", show=["ai ~… ay"]),
 ]),
 "oa-ow": dict(title="oa and ow", steps=[
  dict(say="The long {O} sound has two favorite spellings too. {O} {A}, and {O} {W}.", show=["oa ow"]),
  dict(say="{O} {A} goes in the middle. Like boat, and road.", show=["=b-[oa]-t :🚤", "=r-[oa]-d :🛣️"]),
  dict(say="{O} {W} goes at the end. Like snow, and grow.", show=["=s-n-[ow] :❄️", "=g-r-[ow] :🌱"]),
  dict(say="Which one goes in the middle of goat?", show=["=g ? =t :🐐"], choices=["oa","ow"], ans=0, after="Yes! In the middle, we use {O} {A}."),
  dict(say="Which one goes at the end of slow?", show=["=s-l ? :🐢"], choices=["oa","ow"], ans=1, after="Yes! At the end, we use {O} {W}."),
  dict(say="In the middle? {O} {A}. At the end? {O} {W}.", show=["oa ~… ow"]),
 ]),
 "ar-or": dict(title="Bossy r", steps=[
  dict(say="When {R} comes right after a vowel, it gets bossy. It changes the vowel's sound.", show=["a ~+ r ~→ ar"]),
  dict(say="{A} {R} makes the sound in car, and star.", show=["=c-[ar] :🚗", "=s-t-[ar] :⭐"]),
  dict(say="{O} {R} makes the sound in corn, and fork.", show=["=c-[or]-n :🌽", "=f-[or]-k :🍴"]),
  dict(say="Which one is in the middle of farm?", show=["=f ? =m :🚜"], choices=["or","ar"], ans=1, after="Yes! Farm has {A} {R}."),
  dict(say="Which one is in the middle of horn?", show=["=h ? =n :📯"], choices=["or","ar"], ans=0, after="Yes! Horn has {O} {R}."),
 ]),
 "er-ir-ur": dict(title="er, ir and ur", steps=[
  dict(say="Here is something tricky. Three different spellings make the very same sound.", show=["er ir ur"]),
  dict(say="{E} {R}, like in her. {I} {R}, like in bird. {U} {R}, like in turn.", show=["=h-[er]", "=b-[ir]-d :🐦", "=t-[ur]-n :↩️"]),
  dict(say="They sound the same. So we learn each word, one at a time.", show=["er ir ur"]),
  dict(say="Bird is spelled with which one?", show=["=b ? =d :🐦"], choices=["ur","ir","er"], ans=1, after="Yes! Bird has {I} {R}."),
  dict(say="Her is spelled with which one?", show=["=h ?"], choices=["er","ur","ir"], ans=0, after="Yes! Her has {E} {R}."),
  dict(say="Turn is spelled with which one?", show=["=t ? =n :↩️"], choices=["ir","er","ur"], ans=2, after="Yes! Turn has {U} {R}."),
 ]),
 "oo": dict(title="Double o", steps=[
  dict(say="Double {O} makes two sounds. One is long, like in moon.", show=["=m-[oo]-n :🌙"]),
  dict(say="The other is short, like in book.", show=["=b-[oo]-k :📖"]),
  dict(say="Both are spelled the same way. Two {Os}, side by side.", show=["oo"]),
  dict(say="Which one is in the middle of spoon?", show=["=s-p ? =n :🥄"], choices=["o","oo","u"], ans=1, after="Yes! Spoon has double {O}."),
  dict(say="Which one is in the middle of foot?", show=["=f ? =t :🦶"], choices=["oo","u"], ans=0, after="Yes! Foot has double {O}."),
 ]),
 "ou-ow": dict(title="ou and ow", steps=[
  dict(say="Here is the sound you make when something hurts. Ow! It has two spellings. {O} {U}, and {O} {W}.", show=["ou ow"]),
  dict(say="{O} {U} likes the middle of a word. Like cloud, and house.", show=["=c-l-[ou]-d :☁️", "=h-[ou]-s-e :🏠"]),
  dict(say="{O} {W} likes the end of a word. Like cow, and now. You will also see it before {N} and {L}, like in down, and owl.", show=["=c-[ow] :🐄", "=d-[ow]-n :⬇️"]),
  dict(say="Which one is in the middle of mouse?", show=["=m ? =s-e :🐭"], choices=["ow","ou"], ans=1, after="Yes! Mouse has {O} {U}."),
  dict(say="Which one is at the end of cow?", show=["=c ? :🐄"], choices=["ow","ou"], ans=0, after="Yes! Cow ends with {O} {W}."),
 ]),
 "oi-oy": dict(title="oi and oy", steps=[
  dict(say="This sound has two spellings. {O} {I}, and {O} {Y}.", show=["oi oy"]),
  dict(say="{O} {I} goes in the middle. Like coin, and boil.", show=["=c-[oi]-n :🪙", "=b-[oi]-l :♨️"]),
  dict(say="{O} {Y} goes at the end. Like boy, and toy.", show=["=b-[oy] :👦", "=t-[oy] :🧸"]),
  dict(say="Which one is in the middle of coin?", show=["=c ? =n :🪙"], choices=["oy","oi"], ans=1, after="Yes! In the middle, we use {O} {I}."),
  dict(say="Which one is at the end of toy?", show=["=t ? :🧸"], choices=["oy","oi"], ans=0, after="Yes! At the end, we use {O} {Y}."),
  dict(say="In the middle? {O} {I}. At the end? {O} {Y}.", show=["oi ~… oy"]),
 ]),
}

UI = {
 "hello": "Hi! Welcome to the hive. Let's make some honey!",
 "back": "Welcome back! Let's make some honey.",
 "home_help": "Tap the big yellow button to play.",
 "place_intro": "Let's find out what you already know. I will say a word. You tap the letters to spell it.",
 "place_done": "Great spelling! Now I know just where to start.",
 "tut_listen": "Listen to the word.",
 "tut_tap": "Now tap the letters to spell it. Start with the first sound.",
 "build_help": "Tap the letters to spell the word. Tap the speaker to hear it again. Tap the turtle to hear it slowly. Tap the speech bubble to hear it in a sentence.",
 "bee_intro": "Time to spell like a spelling bee! Spell the whole word, all by yourself. Then tap the green check.",
 "bee_help": "Spell the whole word. Then tap the green check. Tap the arrow to erase a letter. Tap the speech bubble to hear the word in a sentence.",
 "sleepy": "A sleepy bee! Spell its word to wake it up.",
 "woke": "You woke up the bee!",
 "almost": "Almost! Let's build it together.",
 "try1": "Try a different letter.",
 "try2": "Listen again.",
 "try3": "Not that one. Try again.",
 "hint": "Tap the glowing letter.",
 "p1": "Great job!", "p2": "You got it!", "p3": "Super spelling!", "p4": "Sweet as honey!",
 "p5": "Wonderful!", "p6": "You did it!", "p7": "Buzz, buzz! Well done!", "p8": "Perfect!",
 "h1": "Good fixing!", "h2": "You kept trying. Nice work!", "h3": "There it is!",
 "heart": "You know this word by heart!",
 "stretch": "Here comes a tricky one. Just try your best!",
 "end1": "All done! Look at all that honey!",
 "end2": "The hive is growing. See you next time!",
 "levelup": "You opened a new honeycomb! A new bee friend came to say hello.",
 "lesson_intro": "The queen bee has a secret to share.",
 "lesson_done": "Now you know the queen's secret!",
 "lesson_wrong": "Not quite. Try another one.",
 "tap_next": "Tap the arrow to keep going.",
 "game_earned": "You earned a bubble game! Tap the bubbles to play.",
 "game_intro": "Pop every bubble that matches the queen's letter!",
 "game_next": "Here comes a new letter!",
 "game_done": "You popped them all! What a bubble buster!",
}

# sound keys: phoneme string for the experimental computer-made letter sounds + example for the recording screen
SOUNDS = [
 ("a","æ","a as in cat"),("e","ɛ","e as in bed"),("i","ɪ","i as in pig"),("o","ɑ","o as in hot"),("u","ʌ","u as in sun"),
 ("ay","A","long a as in cake, rain, day"),("ee","i","long e as in bee, sea"),("ie","I","long i as in bike"),("oh","O","long o as in home, boat, snow"),
 ("oo","u","oo as in moon, rule"),("yoo","ju","long u as in cube"),("uu","ʊ","oo as in book"),("ow","W","ow as in cow, out"),("oy","Y","oy as in boy, coin"),
 ("ar","ɑɹ","ar as in car"),("or","ɔɹ","or as in corn"),("er","ɜɹ","er as in her, bird, turn"),
 ("b","bə","b as in bat"),("k","kə","c, k and ck as in cat, kit, duck"),("d","də","d as in dog"),("f","f","f as in fan"),("g","ɡə","g as in got"),
 ("h","hə","h as in hat"),("j","ʤə","j as in jam"),("l","l","l as in leg"),("m","m","m as in map"),("n","n","n as in net"),("p","pə","p as in pig"),
 ("kw","kwə","qu as in queen"),("r","ɹ","r as in red"),("s","s","s as in sun"),("t","tə","t as in top"),("v","v","v as in van"),("w","wə","w and wh as in wet, when"),
 ("ks","ks","x as in box"),("y","jə","y as in yes"),("z","z","z as in zip"),("sh","ʃ","sh as in ship"),("ch","ʧə","ch as in chip"),("th","θ","th as in thin"),("ng","ŋ","ng as in ring"),
]

PLACEMENT = [  # (first level id of the stage, probe words)
 ("a", ["map","pig","bed"]), ("ck1", ["kid","duck","bell"]), ("sh", ["ship","chin","bath"]), ("bl1", ["frog","jump","ring"]),
 ("ae", ["cake","bike","home"]), ("ee", ["feet","rain","boat"]), ("ar", ["star","bird","moon"]),
]

def build():
    order = {lv["id"]: i for i, lv in enumerate(LEVELS)}
    words, seen, levels = {}, {}, []
    for i, lv in enumerate(LEVELS):
        ids = []
        for tok in lv["words"].split():
            w, _, emo = tok.partition("/")
            assert re.fullmatch(r"[a-z]+", w), w
            assert w not in seen, f"duplicate {w} in {lv['id']} and {seen.get(w)}"
            seen[w] = lv["id"]
            g = segment(w, i, order)
            assert "".join(g) == w
            words[w] = dict(g=g, k=sound_keys(w, g, lv), l=i, **({"e": emo} if emo else {}))
            ids.append(w)
        label = lv["label"] if ("|" in lv["label"] or lv["id"] == "ck1") else lv["label"].replace(" ", "|")
        levels.append(dict(id=lv["id"], label=label, title=lv["title"], kind=lv["kind"], lesson=lv.get("lesson"), teams=lv.get("teams", []), words=ids))
    for les in [lv["lesson"] for lv in levels if lv["lesson"]]: assert les in LESSONS, les
    for st, probes in PLACEMENT:
        assert st in order
        for p in probes: assert p in words, p
    sentences = {}
    for ln in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sentences.txt"), encoding="utf-8"):
        ln = ln.rstrip("\n")
        if not ln: continue
        w, a, b = ln.split("|")
        assert w in words, w
        for t in (a, b): assert re.search(r"(?<![a-z])" + w + r"(?![a-z])", t.lower()), (w, t)
        sentences[w] = [a, b]
    assert set(sentences) == set(words), set(words) ^ set(sentences)
    return dict(levels=levels, words=words, lessons=LESSONS, ui=UI, sentences=sentences, sounds=[dict(k=k, ph=ph, ex=ex) for k, ph, ex in SOUNDS],
                placement=[dict(level=order[st], words=p) for st, p in PLACEMENT])

if __name__ == "__main__":
    c = build()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "content.json")
    json.dump(c, open(out, "w"), ensure_ascii=False, indent=0)
    print("levels", len(c["levels"]), "words", len(c["words"]), "lessons", len(c["lessons"]), "ui", len(c["ui"]))
    if "-v" in sys.argv:
        for lv in c["levels"]:
            print(lv["id"], len(lv["words"]), " ".join("-".join(c["words"][w]["g"]) for w in lv["words"] if any(len(x) > 1 for x in c["words"][w]["g"]) or lv["kind"] == "magic"))
