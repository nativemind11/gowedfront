#!/usr/bin/env python3
"""Prints level / top score / picks of CulmeraAssist.analyze for sentences in en, ar, fr, de (and the page language switched per sentence).
Usage: python3 tools/assist-probe.py            (server on :8765).  Add your own sentences to CASES."""
import json, sys
from playwright.sync_api import sync_playwright
CASES = [
 # (lang, sentence, expected: set of slugs that are acceptable as top, or 'none' for "different from ready-made")
 ('en','I want an online store to sell handmade candles',{'online-store'}),
 ('en','I need a booking system for my dental clinic',{'appointments'}),
 ('en','follow up customers',{'crm'}),
 ('en','ecomerce website',{'online-store'}),
 ('en','a website for my restaurant with a menu',{'hospitality-site','table-booking'}),
 ('en','track leads and sales pipeline for my team',{'crm'}),
 ('en','I want to build a spaceship simulator for astronauts','none'),
 ('en','a robot that cooks dinner','none'),
 ('en','blog about travel',{'content-media','travel'}),
 ('ar','عايز متجر الكتروني ابيع فيه منتجاتي',{'online-store'}),
 ('ar','محتاج نظام حجز مواعيد للعيادة',{'appointments'}),
 ('ar','عايز اتابع العملاء والمبيعات',{'crm'}),
 ('ar','أريد موقع لشركتي',{'corporate'}),
 ('ar','عاوز اعمل سفينة فضاء تحاكي رحلات رواد الفضاء','none'),
 ('ar','عايز روبوت يطبخ الغدا','none'),
 ('fr','Je veux une boutique en ligne pour vendre mes produits',{'online-store'}),
 ('fr','J ai besoin d un système de réservation pour mon salon',{'appointments'}),
 ('fr','site pour mon restaurant',{'hospitality-site','table-booking'}),
 ('fr','Je veux construire un simulateur de vaisseau spatial','none'),
 ('de','Ich brauche ein Buchungssystem für meine Praxis',{'appointments'}),
 ('de','Ich will einen Onlineshop für meine Produkte',{'online-store'}),
 ('de','Ich brauche eine Website für mein Unternehmen',{'corporate'}),
 ('de','Kundenverwaltung für mein Vertriebsteam',{'crm'}),
 ('de','Ich will einen Raumschiff-Simulator bauen','none'),
]
extra = [a for a in sys.argv[1:]]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.goto('http://localhost:8765/'); pg.wait_for_timeout(800)
    bad = 0
    for lang, s, exp in CASES + [('en', e, None) for e in extra]:
        r = pg.evaluate("t=>{const a=CulmeraAssist.analyze(t);return {level:a.level,top:a.res[0]&&a.res[0].slug,score:a.res[0]?+a.res[0].score.toFixed(2):0,picks:a.picks.map(x=>x.slug)}}", s)
        good = exp is None or (r['level'] == 'none' if exp == 'none' else (r['top'] in exp and r['level'] in ('strong','possible')))
        bad += 0 if good else 1
        print('%s %-3s %-8s %-5s %-16s %s' % ('ok ' if good else 'BAD', lang, r['level'], r['score'], r['top'], s))
    print('%d unexpected' % bad); b.close()
