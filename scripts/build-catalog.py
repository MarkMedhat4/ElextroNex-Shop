#!/usr/bin/env python3
"""Builds data/approved-catalog.json and supabase/seed.sql from the owner-approved price list.
Prices are in EGP in this file and converted to integer piastres. Run: python3 scripts/build-catalog.py"""
import json, re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
cats = [
 ("electronic-components","Electronic Components","المكونات الإلكترونية",1),
 ("microcontrollers-boards","Microcontrollers & Development Boards","المتحكمات الدقيقة ولوحات التطوير",2),
 ("sensors","Sensors","الحساسات",3),
 ("wires-connectors","Wires & Connectors","الأسلاك والموصلات",4),
 ("modules-displays","Modules & Displays","الوحدات والشاشات",5),
 ("motors-actuators","Motors & Actuators","المحركات والمضخات",6),
 ("power-supply","Power Supply","مصادر التغذية",7),
 ("prototyping-assembly","Prototyping & Assembly","مستلزمات التجميع والتجارب",8),
 ("calibration-materials","Calibration Materials","مواد المعايرة",9),
 ("robotics-kits","Robotics & Kits","الروبوتات والمجموعات",10),
]
P=[]  # (cat, en, ar, egp or None, unit, pack_size)
def add(cat,en,ar,egp,unit="piece",pack=None): P.append((cat,en,ar,egp,unit,pack))
EC="electronic-components"
for g in ["NOT","AND","OR","XOR","XNOR","NAND","NOR"]:
    add(EC,f"{g} Logic Gate IC",f"دائرة متكاملة بوابة {g}",20)
add(EC,"Capacitor","مكثف",1)
add(EC,"Ceramic Capacitor 22pF","مكثف سيراميك 22pF",1)
add(EC,"Ceramic Capacitor 100nF","مكثف سيراميك 100nF",1)
add(EC,"Electrolytic Capacitor 470µF 25V","مكثف إلكتروليتي 470µF 25V",5)
for c,a in [("Red","أحمر"),("Green","أخضر"),("Blue","أزرق")]:
    add(EC,f"LED {c}",f"ثنائي ضوئي LED {a}",2)
add(EC,"Resistor (pack of 10)","مقاومة (عبوة 10 قطع)",1,"pack",10)
add(EC,"BJT Transistor","ترانزستور BJT",1)
add(EC,"MOSFET","ترانزستور MOSFET",50)
add(EC,"1N4007 Diode","ديود 1N4007",1)
add(EC,"DIP Switch 8-Pin","مفتاح DIP ثماني الأطراف",15)
add(EC,"Push Button Large","زر ضغط كبير",2)
add(EC,"Push Button Small","زر ضغط صغير",1)
add(EC,"Relay Module 1-Channel 5V","وحدة ريلاي قناة واحدة 5V",30)
add(EC,"Magnetic Buzzer 3V 12mm","بازر مغناطيسي 3V 12mm",10)
add(EC,"Buzzer SFM-20B","بازر SFM-20B",10)
MB="microcontrollers-boards"
add(MB,"ESP32 Development Board","لوحة تطوير ESP32",300)
add(MB,"Arduino Uno R3","أردوينو أونو R3",500)
add(MB,"ATmega32","متحكم ATmega32",650)
add(MB,"ATmega32A-PU (DIP-40)","متحكم ATmega32A-PU (DIP-40)",250)
add(MB,"Tiva C LaunchPad TM4C123GXL","لوحة Tiva C LaunchPad TM4C123GXL",3000)
S="sensors"
add(S,"PH Sensor","حساس درجة الحموضة PH",4)
add(S,"TDS Sensor with Board Module","حساس TDS مع وحدة الدائرة",500)
add(S,"Turbidity Sensor with Board Module","حساس العكارة مع وحدة الدائرة",500)
add(S,"DS18B20 Waterproof Temperature Sensor","حساس حرارة DS18B20 مقاوم للماء",40)
add(S,"DS18B20 Temperature Sensor Adapter Module","وحدة محول حساس الحرارة DS18B20",40)
add(S,"Water Flow Sensor YF-S201C","حساس تدفق المياه YF-S201C",300)
add(S,"Water Level Sensor","حساس مستوى المياه",100)
add(S,"Water Level Float Switch","مفتاح عوامة مستوى المياه",90)
add(S,"MQ-5 Gas Sensor Module","وحدة حساس الغاز MQ-5",90)
add(S,"LDR GL5537 (2 Pieces)","مقاومة ضوئية LDR GL5537 (قطعتان)",5,"pack",2)
add(S,"Soil Moisture Sensor","حساس رطوبة التربة",50)
add(S,"SR501 PIR Motion Sensor","حساس حركة PIR SR501",70)
add(S,"Water Leakage Detector 5C-05","كاشف تسرب المياه 5C-05",110)
add(S,"ADS1115 16-Bit ADC 4-Channel","محول ADS1115 رقمي 16 بت 4 قنوات",300)
W="wires-connectors"
for kind,ar in [("Male to Male","ذكر إلى ذكر"),("Female to Female","أنثى إلى أنثى"),("Male to Female","ذكر إلى أنثى")]:
    for cm in (10,20,30):
        add(W,f"Jumper Wire {kind} {cm} cm",f"سلك توصيل {ar} {cm} سم",1,"wire")
add(W,"PHR-2 JST-PH Connector with Cable","موصل PHR-2 JST-PH مع كابل",3.75)
add(W,"Male Pin Header 40","دبوس ذكر Pin Header 40",5)
add(W,"Female Pin Header 40","دبوس أنثى Pin Header 40",5)
add(W,"Terminal Block 2 Pin","مشبك توصيل Terminal Block 2 طرف",10)
add(W,"DC Jack Female + Wire","مقبس DC أنثى مع سلك",10)
M="modules-displays"
add(M,"Character LCD 16×2","شاشة LCD حروف 16×2",110)
add(M,"I2C Module for LCD","وحدة I2C لشاشة LCD",40)
add(M,"LCD 16×2 + I2C","شاشة LCD 16×2 مع وحدة I2C",150)
add(M,"CP2102 USB to TTL UART Converter","محول CP2102 من USB إلى TTL UART",300)
add(M,"HC-06 Bluetooth Module","وحدة بلوتوث HC-06",200)
add(M,"DS1307 RTC Module","وحدة ساعة حقيقية DS1307",60)
add(M,"DC Input Voltage Module to Breadboard","وحدة تغذية للـ Breadboard",30)
A="motors-actuators"
add(A,"Horizontal Submersible Water Pump 5V","مضخة مياه غاطسة أفقية 5V",50)
add(A,"SG90 Micro Servo (with horns/holders)","محرك سيرفو SG90 (مع الملحقات)",100)
add(A,"PVC Tube 6×8mm (per meter)","خرطوم PVC مقاس 6×8mm (للمتر)",40,"meter")
PS="power-supply"
add(PS,"5V Adapter","محول كهرباء 5V",100)
add(PS,"CR2032 Coin Cell","بطارية زر CR2032",20)
PA="prototyping-assembly"
add(PA,"Breadboard 830 Point","بريد بورد 830 نقطة",40)
add(PA,"IC Socket 40 Pin","قاعدة دائرة متكاملة 40 طرف",5)
add(PA,"Crystal 8.000MHz","كريستال 8.000MHz",5)
add(PA,"Vero Board FR-4 (6×8cm)","لوحة فيرو FR-4 (6×8 سم)",15)
add(PA,"Silicone Wire AWG-22 (per meter)","سلك سيليكون AWG-22 (للمتر)",50,"meter")
add(PA,"Nylon Standoff 12mm (10 Pieces)","قواعد نايلون 12mm (10 قطع)",15,"pack",10)
add(PA,"M3 Screw + Nut (10 Pieces)","مسمار M3 مع صامولة (10 قطع)",None,"pack",10)
add("calibration-materials","PH Buffer / PH Calibration Solution","محلول معايرة PH",10)

prefix={c[0]:"".join(w[0] for w in c[0].split("-")).upper() for c in cats}
counts={}
out=[]
def slugify(s): return re.sub(r"-+","-",re.sub(r"[^a-z0-9]+","-",s.lower().replace("µ","u").replace("×","x"))).strip("-")
for cat,en,ar,egp,unit,pack in P:
    counts[cat]=counts.get(cat,0)+1
    sku=f"ENX-{prefix[cat]}-{counts[cat]:03d}"
    out.append(dict(sku=sku,slug=slugify(en),category=cat,name_en=en,name_ar=ar,
        price_cents=None if egp is None else round(egp*100),unit=unit,pack_size=pack))
assert len({o["slug"] for o in out})==len(out), "slug collision"
(root/"data"/"approved-catalog.json").write_text(json.dumps({"categories":[dict(slug=a,name_en=b,name_ar=c,sort_order=d) for a,b,c,d in cats],"products":out},ensure_ascii=False,indent=2),encoding="utf-8")
q=lambda s:"'"+s.replace("'","''")+"'"
sql=["-- GENERATED by scripts/build-catalog.py from the owner-approved price list. Do not edit by hand.","-- Stock quantities were NOT provided: track_inventory=false until the admin enters real stock.","begin;"]
for slug,en,ar,so in [(a,b,c,d) for a,b,c,d in cats]:
    sql.append(f"insert into categories(slug,name_en,name_ar,sort_order) values ({q(slug)},{q(en)},{q(ar)},{so}) on conflict (slug) do update set name_en=excluded.name_en,name_ar=excluded.name_ar,sort_order=excluded.sort_order;")
for o in out:
    st="active" if o["price_cents"] is not None else "draft"
    sql.append("insert into products(sku,slug,category_id,name_en,name_ar,price_cents,unit,pack_size,track_inventory,status) values "
      f"({q(o['sku'])},{q(o['slug'])},(select id from categories where slug={q(o['category'])}),{q(o['name_en'])},{q(o['name_ar'])},{'null' if o['price_cents'] is None else o['price_cents']},{q(o['unit'])},{o['pack_size'] or 'null'},false,'{st}') "
      "on conflict (sku) do nothing;")
sql.append("commit;")
(root/"supabase"/"seed.sql").write_text("\n".join(sql)+"\n",encoding="utf-8")
print(len(out),"products;",sum(1 for o in out if o["price_cents"] is None),"draft")
