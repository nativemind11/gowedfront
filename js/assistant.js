/* CULMERA smart search + free brief assistant.
   Runs entirely in the visitor's browser: no API, no key, no cost, and nothing the visitor types is sent anywhere by this file.
   It is NOT a language model. It is a multilingual keyword and spelling-tolerant matcher with a small lexicon (Arabic, English, French, German).
   It reads the visitor's own words, finds the closest services in the catalogue, picks out the details that were mentioned
   (payments, accounts, mobile, languages ...) and writes a short English note for the team into the brief.
   MUST load right after js/catalog.js and BEFORE js/lang-apply.js (it keeps the English service names for the team note).
   Public: window.CulmeraAssist = { norm, rank, analyze, strings, noteBlock, stripNote, intentOf, en } */
(function(){
'use strict';
var CAT=window.CATALOG,EN={};
if(CAT&&CAT.types)CAT.types.forEach(function(t){EN[t.slug]=t.name});

/* ---------- text normalising ---------- */
function norm(s){
 return String(s==null?'':s).toLowerCase().normalize('NFKD')
  .replace(/[\u0300-\u036f]/g,'').replace(/[\u064B-\u065F\u0670\u0640]/g,'')
  .replace(/[\u0623\u0625\u0622\u0671]/g,'\u0627').replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647')
  .replace(/\u0624/g,'\u0648').replace(/\u0626/g,'\u064A').replace(/\u06A9/g,'\u0643').replace(/\u06CC/g,'\u064A')
  .replace(/[\u0660-\u0669]/g,function(d){return String(d.charCodeAt(0)-1632)})
  .replace(/[^\p{L}\p{N}+#]+/gu,' ').trim()}
var AR=/[\u0600-\u06FF]/;
function stem(t){
 if(AR.test(t)){
  var p=/^(وال|بال|كال|فال|لل|ال)/;if(p.test(t)&&t.replace(p,'').length>=3)t=t.replace(p,'');
  else if(/^[وبلفك]/.test(t)&&t.length>=5)t=t.slice(1);
  var m=t.match(/(وا|ات|ان|ين|ون|ها|هم|يه|ي|ه|ك)$/);if(m&&t.length-m[1].length>=3)t=t.slice(0,-m[1].length);
  return t}
 if(t.length>5){if(/ies$/.test(t))return t.slice(0,-3)+'y';if(/(ing|ers|ion)$/.test(t)&&t.length>6)return t.slice(0,-3);if(/(es|ed)$/.test(t))return t.slice(0,-2)}
 if(t.length>3&&/s$/.test(t)&&!/ss$/.test(t))return t.slice(0,-1);
 return t}
var STOP=new Set(('في من علي الي عن هو هي انا نحن انت عايز عاوز عايزه عاوزه محتاج محتاجه احتاج اريد ابغي ابي بدي لو ان او و ثم كل ده دي دا هذا هذه التي الذي مع بس كده يكون ممكن عشان علشان لان حتي ايه اي ما لا مش لم لن قد كان يعمل نعمل اعمل عمل بيه ليه فيه بتاع بتاعي الخاص خاص لدي عندي عندنا لازم يبقي تبقي اللي ال '
 +'about the a an i we you want need to for my our of and with in on is are be like that this it have has make build create me us your can could would should please help get do does at by from as or if so some any more '
 +'le la les un une je veux besoin de du des pour mon ma mes et avec sur dans est que qui '
 +'der die das ein eine ich will brauche fur mein meine und mit auf ist zu von').split(' ').map(function(x){return stem(norm(x))}).filter(Boolean));
function toks(s){return norm(s).split(' ').filter(Boolean)}
function stoks(s){return toks(s).map(stem).filter(function(t){return t.length>1&&!STOP.has(t)})}
function lev(a,b,max){
 if(a===b)return 0;var la=a.length,lb=b.length;if(Math.abs(la-lb)>max)return max+1;
 var prev=[],cur=[],i,j;for(j=0;j<=lb;j++)prev[j]=j;
 for(i=1;i<=la;i++){cur[0]=i;var best=cur[0];
  for(j=1;j<=lb;j++){var c=a[i-1]===b[j-1]?0:1;cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+c);
   if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])cur[j]=Math.min(cur[j],prev[j-2]+c);
   if(cur[j]<best)best=cur[j]}
  if(best>max)return max+1;var t=prev;prev=cur;cur=t}
 return prev[lb]}

/* things outside what CULMERA builds from a catalogue: a weak match next to one of these words is not a match */
var ODD=new Set('spaceship rocket astronaut astronauts space spacecraft satellite فضاء صاروخ صواريخ رواد فضائيه مركبه vaisseau spatial fusee fusees astronaute raumschiff weltraum rakete astronauten'.split(' ').map(function(x){return stem(norm(x))}));

/* ---------- the lexicon: what people actually write for each service (slug|term;term;...) ---------- */
var LEX=[
'corporate|موقع شركة;موقع مؤسسة;موقع رسمي;موقع شركتي;موقع لشركتي;موقع شركتنا;موقع لشركتنا;موقع تعريفي;company website;corporate site;business website;about us;site entreprise;firmenwebsite;unternehmenswebsite;unternehmen;webseite unternehmen;entreprise;societe;ma societe;mon entreprise',
'landing-page|صفحة هبوط;لاندنج;صفحة حملة;صفحة واحدة;صفحة بيع;landing page;campaign page;one page;sales page;page d atterrissage;landingpage',
'portfolio|بورتفوليو;معرض اعمال;موقع شخصي;سيرتي الذاتية;مصور;مصمم;فريلانسر;portfolio;personal website;personal site;cv website;my work;site personnel;persoenliche website',
'hospitality-site|موقع مطعم;موقع كافيه;موقع فندق;مطعم;كافيه;منيو;قائمة الطعام;restaurant website;cafe;hotel website;menu;bistro;restaurant;site restaurant;speisekarte',
'events|موقع مناسبة;موقع فعالية;فعالية;حفل;زفاف;عرس;دعوة;event website;wedding;invitation;event;evenement;hochzeit;veranstaltung',
'nonprofit|جمعية خيرية;جمعية;تبرعات;تبرع;مؤسسة خيرية;غير ربحي;خيري;ngo;charity;donation;donations;non profit;nonprofit;fundraising;association;spenden;verein',
'education-showcase|موقع مدرسة;موقع جامعة;حضانة;معهد;مدرسة;جامعة;school website;university website;academy site;nursery;school;ecole;schule',
'institutional|جهة حكومية;موقع مؤسسي;هيئة;وزارة;نقابة;غرفة تجارية;institution;public body;authority website;ministry;municipality;بلدية;organisme public;behoerde',
'microsite|موقع مصغر;ميكروسايت;موقع صغير;موقع لمنتج;microsite;mini site;small site;product microsite',
'content-media|مدونة;مجلة;اخبار;بودكاست;موقع اخباري;مقالات;صحيفة;blog;magazine;news site;news;podcast;articles;publishing;journal;zeitung;travel blog;blog de voyage;reiseblog',
'docs-knowledge|قاعدة معرفة;توثيق;وثائق;مركز مساعدة;دليل المستخدم;documentation;knowledge base;help center;wiki;docs;base de connaissances;wissensdatenbank',
'online-store|متجر الكتروني;متجر;موقع بيع;بيع اونلاين;بيع منتجات;تجارة الكترونية;سلة;دفع;شحن;ecommerce;ecomerce;ecommerse;e commerce;e comerce;online store;shop;sell products;sell online;webshop;shopify;woocommerce;boutique en ligne;vendre en ligne;onlineshop;verkaufen',
'digital-store|منتجات رقمية;بيع كتب;بيع كورسات;بيع ملفات;قوالب;تحميل;digital products;ebooks;ebook;downloads;software licenses;sell files;sell templates;produits numeriques;digitale produkte',
'subscriptions|اشتراكات;اشتراك;عضوية;عضويات;دفع شهري;اشتراك شهري;subscription;subscriptions;membership;recurring;monthly plan;paywall;abonnement;mitgliedschaft',
'marketplace|سوق الكتروني;منصة بائعين;عدة بائعين;متعدد البائعين;ماركت بليس;سوق;زي امازون;marketplace;multi vendor;multivendor;sellers platform;like amazon;like olx;place de marche;marktplatz',
'b2b-wholesale|جملة;تجار جملة;بيع بالجملة;موزعين;طلبيات كبيرة;wholesale;b2b;bulk orders;distributors;reseller;grossiste;grosshandel',
'dropshipping-pod|دروبشيبنج;دروب شوبينج;طباعة عند الطلب;بيع بدون مخزون;dropshipping;drop shipping;print on demand;pod;tshirt printing',
'auctions-rentals|مزاد;مزادات;مزايدة;auction;auctions;bidding;rental platform;encheres;auktion',
'catalog-orders|كتالوج;طلب عبر واتساب;واتساب;دفع عند الاستلام;كاش;catalog;catalogue;whatsapp orders;cash on delivery;cod;commande whatsapp',
'configurator-store|تخصيص منتج;منتج مخصص;تصميم منتج;اختيار الالوان;customizable;custom product;product builder;personalize;product customizer;produit personnalise',
'appointments|حجز مواعيد;مواعيد;حجز موعد;عيادة;صالون;كوافير;مركز تجميل;appointment;appointments;booking;schedule;consultation;calendly;barber;salon;rendez vous;termin;terminbuchung;reservation de rendez vous;buchungssystem;terminplanung;terminvergabe;praxis;clinic;dental clinic;booking system;reservation system;medical appointment;doctor appointment;book appointments;prise de rendez vous;systeme de reservation',
'stays|حجز فنادق;شاليه;شاليهات;اقامة;حجز غرف;فندق;فيلا;hotel booking;chalet;airbnb;short stay;vacation rental;guest house;reservation hotel;ferienwohnung',
'table-booking|حجز طاولات;حجز طاولة;سلسلة مطاعم;table booking;restaurant reservation;reservations;restaurant chain;reservation de table;tischreservierung',
'ticketing|تذاكر;حجز تذاكر;بيع تذاكر;حفلات;مسرح;سينما;ticket;tickets;ticketing;event booking;qr ticket;billetterie;eintrittskarten',
'rentals|تأجير سيارات;ايجار سيارات;تأجير معدات;تأجير قاعات;ايجار;تاجير;rent a car;car rental;equipment rental;venue rental;location de voiture;autovermietung',
'on-demand|خدمات عند الطلب;خدمة منزلية;خدمات منزلية;توصيل;سباك;كهربائي;زي اوبر;طلب خدمة;on demand;uber like;home services;delivery app;handyman;service a domicile;lieferdienst',
'travel|سياحة;رحلات;وكالة سفر;حجز رحلات;حج;عمرة;travel agency;tourism;tours;trip booking;flights;voyage;tourisme;reisebuero;travel;reisen;reise;viaggi',
'saas|ساس;saas;برنامج اشتراكات;منصة برمجية;software as a service;web app;تطبيق ويب;منتج برمجي;startup;ستارت اب;logiciel en ligne',
'crm|كرم;سي ار ام;crm;ادارة العملاء;متابعة العملاء;عملاء محتملين;ليدز;leads;sales pipeline;مبيعات;فريق مبيعات;customer management;customer relationship;متابعة المبيعات;sales team;lead management;gestion client;kundenverwaltung;gestion de la relation client;follow up customers;follow up leads;customer follow up;track customers;manage customers;kunden verfolgen;vertriebsteam;suivi des clients',
'erp|اي ار بي;erp;تخطيط موارد;نظام متكامل للشركة;ادارة الشركة;نظام شركة;enterprise resource;نظام متكامل;نظام ادارة;gestion d entreprise;unternehmenssoftware',
'hr|موارد بشرية;شؤون موظفين;حضور وانصراف;رواتب;اجازات;موظفين;بصمة;مرتبات;hr;human resources;payroll;attendance;leave management;employees;ressources humaines;personalverwaltung',
'project-management|ادارة مشاريع;متابعة مهام;مهام;تاسكات;كانبان;project management;task management;kanban;tasks;trello;asana;تتبع المشاريع;gestion de projet;projektmanagement',
'accounting|محاسبة;فواتير;فاتورة;ضرائب;مصروفات;ايصالات;فاتورة الكترونية;ضريبة;accounting;invoicing;invoice;bookkeeping;expenses;comptabilite;facturation;buchhaltung;rechnung',
'logistics|مخازن;مخزن;مخزون;لوجستيات;تتبع شحنات;جرد;نقل;اسطول;warehouse;logistics;inventory;shipping tracking;fleet;supply chain;entrepot;lager;lagerverwaltung',
'pos|كاشير;نقطة بيع;pos;point of sale;cashier;ريتيل;فرع;باركود;barcode;retail checkout;caisse;kassensystem',
'property-mgmt|ادارة عقارات;ادارة املاك;ايجارات;مستاجرين;عقود ايجار;اصول;اتحاد ملاك;property management;asset management;tenants;facility;assets;gestion immobiliere;hausverwaltung',
'support-desk|دعم فني;خدمة عملاء;تذاكر دعم;شكاوي;مركز اتصال;helpdesk;help desk;support desk;customer support;ticket system;complaints;live chat;call center;service client;kundensupport',
'documents-esign|توقيع الكتروني;ارشفة;ارشيف;مستندات;عقود;توقيع;ملفات;document management;e signature;esign;docusign;contracts;archive;signature electronique;dokumentenmanagement',
'portals|بوابة عملاء;بوابة موردين;بوابة;حساب للعميل;تسجيل دخول للعملاء;منطقة اعضاء;client portal;supplier portal;customer portal;partner portal;login area;portail client;kundenportal',
'education-lms|منصة تعليمية;كورسات;دورات;تعليم عن بعد;اونلاين كورس;امتحانات;طلاب;مدرسين;دروس خصوصية;lms;e learning;elearning;online courses;learning platform;quiz;students;teachers;plateforme d apprentissage;lernplattform',
'healthcare|عيادة;مستشفى;مستشفيات;طبي;مرضى;ملف طبي;صيدلية;معمل;اسنان;تحاليل;طب;طبيب;healthcare;clinic;hospital;patients;medical records;pharmacy;telemedicine;dentist;doctor;sante;krankenhaus;arztpraxis;praxis',
'fintech|فنتك;مدفوعات;محفظة;تحويلات;قروض;بنك;تمويل;تقسيط;استثمار;fintech;payments;wallet;lending;banking;crypto;investment app;paiement;zahlungen',
'real-estate|عقارات;شقق;بيع شقق;اراضي;سمسار;مطور عقاري;عقار;مشروعات سكنية;real estate;property listing;apartments for sale;broker;developer;listings;immobilier;immobilien',
'automotive|سيارات;معرض سيارات;ورشة;قطع غيار;توكيل;صيانة سيارات;automotive;car dealer;car showroom;garage;auto parts;vehicles;voiture;autohaus',
'hospitality-systems|ادارة فندق;نظام فندقي;ادارة مطعم;ادارة غرف;مطبخ;pms;hotel management;restaurant management;housekeeping;front desk;kitchen display;gestion hoteliere;hotelverwaltung',
'industry-iot|زراعة;مصنع;مصانع;طاقة;انترنت الاشياء;مزرعة;حساسات;انتاج;خط انتاج;iot;agriculture;factory;industrial;energy;sensors;smart farm;scada;production line;usine;fabrik',
'legal|محاماة;مكتب محاماة;قضايا;محامي;قانوني;مستشار قانوني;legal;law firm;case management;lawyer;attorney;litigation;avocat;kanzlei;anwalt',
'government|خدمات حكومية;حكومة;خدمات عامة;مواطنين;تراخيص;e government;government;public services;citizens;municipal;permits;service public;buergerservice',
'media-streaming|بث;ستريمنج;فيديو عند الطلب;اذاعة;قناة;موسيقى;بث مباشر;زي نتفلكس;streaming;vod;video platform;live stream;ott;netflix;music platform;diffusion en direct',
'recruitment|توظيف;وظائف;فريلانسرز;سير ذاتية;شركة توظيف;باحثين عن عمل;recruitment;jobs board;job portal;freelancer platform;hiring;talent;ats;upwork;recrutement;stellenboerse',
'community|مجتمع;شبكة اجتماعية;منتدى;تواصل اجتماعي;دردشة;مجموعات;community;social network;forum;members;social platform;groups;reseau social;gemeinschaft',
'sports-fitness|جيم;نادي رياضي;لياقة;رياضة;تمارين;مدرب;ملعب;gym;fitness;sports club;workout;trainer;salle de sport;fitnessstudio',
'games|العاب;لعبة;جيمز;ترفيه;games;gaming;game;gamification;quiz game;entertainment;esports;jeux;spiele',
'emerging-tech|بلوك تشين;بلوكتشين;ويب3;نفت;ميتافيرس;عملات رقمية;blockchain;web3;nft;metaverse;smart contract;crypto token',
'ai-data-platform|ذكاء اصطناعي;تعلم الي;نموذج;بيانات;تحليل بيانات;تدريب نماذج;ai;machine learning;ml;data platform;llm;gpt;data pipeline;data labeling;intelligence artificielle;kuenstliche intelligenz',
'chatbots|شات بوت;بوت;مساعد ذكي;روبوت محادثة;ردود تلقائية;مساعد افتراضي;chatbot;assistant;virtual assistant;bot;whatsapp bot;telegram bot;ai agent;assistant virtuel',
'automation|اتمتة;اوتوميشن;تقليل شغل يدوي;ربط انظمة;تلقائي;سير عمل;automation;workflow;automate;zapier;rpa;n8n;scheduled tasks;automatisation',
'bi|داشبورد;تقارير;لوحة معلومات;تحليلات;مؤشرات اداء;احصائيات;bi;dashboard;reporting;analytics;kpi;power bi;tableau;business intelligence;tableau de bord;berichte',
'internal-tools|ادوات داخلية;نظام داخلي;تطبيق داخلي للفريق;نظام للموظفين;ادوات الفريق;نماذج داخلية;موافقات;internal tool;back office;admin tool;staff app;approvals;outil interne;interne tools',
'recording-studio|استوديو تسجيل;تسجيل صوتي;تسجيل صوت;تعليق صوتي;دبلجة;تسجيل جمل;recording studio;voice recording;voiceover;audio production;enregistrement vocal;sprachaufnahme',
'interactive-studio|قصص تفاعلية;تفاعلي;سرد قصصي;تجربة تفاعلية;interactive story;storytelling;scrollytelling;interactive experience',
'configurator-3d|مجسم ثلاثي الابعاد;عرض منتج 3d;تخصيص 3d;ثلاثي الابعاد;3d configurator;3d product;product viewer;3d;configurateur 3d',
'virtual-showroom|معرض افتراضي;جولة افتراضية;تور افتراضي;عرض 360;showroom;virtual tour;360;virtual showroom;virtual gallery;visite virtuelle',
'ar|واقع معزز;واقع افتراضي;فلتر;ar;vr;augmented reality;virtual reality;ar experience;try on;realite augmentee',
'launch-campaign|اطلاق منتج;حملة اطلاق;موقع سينمائي;حملة;launch;campaign site;cinematic;product launch;teaser;trailer;lancement',
'digital-twin|توام رقمي;نسخة رقمية;محاكاة;digital twin;operations view;3d plant;monitoring 3d;simulation;jumeau numerique',
'virtual-events|مؤتمر افتراضي;اكسبو;ويبنار;مؤتمر اونلاين;virtual expo;virtual conference;webinar;online event;hybrid event;evenement virtuel',
'interactive-identity|هوية تفاعلية;عرض تقديمي تفاعلي;عرض شركة;هوية بصرية;بروفايل شركة;interactive brand;presentation;brand identity;pitch deck;company profile;identite de marque',
'mobile-apps|تطبيق;تطبيق موبايل;تطبيق جوال;ايفون;اندرويد;تطبيق كمبيوتر;mobile app;ios;android;desktop app;app store;flutter;react native;application;application mobile;handy app',
'integrations|ربط;ربط مع;ربط بوابة دفع;ربط واتساب;api;integration;integrations;webhook;sync;connect systems;payment gateway;integration api;schnittstelle',
'admin-cms|لوحة تحكم;ادارة المحتوى;تحكم في الموقع;تعديل الموقع بنفسي;cms;admin dashboard;admin panel;content management;wordpress;panel;back office cms;gestion de contenu',
'multi-region|متعدد اللغات;عدة لغات;عملة;عملات;ضرائب دول;ترجمة;عربي وانجليزي;لغتين;multi language;multilingual;multi currency;tax;localization;i18n;translation;plusieurs langues;mehrsprachig',
'migration|نقل موقع;نقل بيانات;تغيير منصة;ترحيل;تحديث نظام قديم;migration;migrate;move site;replatform;from wordpress;switch platform;legacy;migrer',
'redesign|اعادة تصميم;تحسين الموقع;موقع قديم;تطوير موقع;تحسين الاداء;سرعة الموقع;سيو;تحسين محركات البحث;redesign;optimise;optimize;refresh;improve my site;old website;seo;refonte;neugestaltung',
'maintenance|صيانة;دعم;استضافة;متابعة;تحديثات;عقد صيانة;maintenance;support;hosting;updates;monitoring;backup;care plan;wartung',
'audit|مراجعة;تدقيق;فحص;تقييم موقع;ثغرات;فحص امني;audit;review;security review;code review;assessment;pentest;revue;pruefung',
'training|تدريب;دورات للفريق;شرح;توثيق للفريق;دليل استخدام;training;documentation;handover;onboarding;tutorials;formation;schulung'
];

/* ---------- details the visitor mentioned (shown back to them; the English label goes in the team note) ---------- */
/* id | [en, ar, fr, de] | kind | terms */
var SIG=[
['payments',['Online payments','دفع إلكتروني','Paiement en ligne','Online-Zahlung'],'دفع;مدفوعات;بطاقة;فيزا;كارت;فوري;payment;payments;pay online;stripe;paypal;checkout;paiement;zahlung'],
['accounts',['User accounts and login','حسابات وتسجيل دخول','Comptes et connexion','Konten und Login'],'تسجيل دخول;حسابات;اعضاء;عضوية;login;accounts;sign in;members area;connexion;anmeldung'],
['roles',['Roles and permissions','أدوار وصلاحيات','Rôles et droits','Rollen und Rechte'],'صلاحيات;ادوار;مدير ومشرف;roles;permissions;admin and staff;droits d acces'],
['dashboard',['Dashboard and reports','لوحة تحكم وتقارير','Tableau de bord et rapports','Dashboard und Berichte'],'داشبورد;لوحة تحكم;تقارير;احصائيات;dashboard;reports;analytics;rapports;berichte'],
['mobile',['Mobile app','تطبيق جوال','Application mobile','Mobile App'],'موبايل;تطبيق;اندرويد;ايفون;mobile;android;ios;app;handy'],
['multilang',['Several languages / Arabic RTL','عدة لغات / عربي','Plusieurs langues','Mehrere Sprachen'],'لغات;عربي وانجليزي;ترجمة;عربي;multilingual;languages;translation;arabic;rtl;langues;sprachen'],
['notifications',['Notifications (email / SMS / WhatsApp)','إشعارات (بريد / رسائل / واتساب)','Notifications','Benachrichtigungen'],'اشعارات;تنبيهات;رسائل;ايميل;واتساب;notifications;alerts;email;sms;whatsapp;benachrichtigung'],
['inventory',['Inventory and stock','مخزون','Stock et inventaire','Lagerbestand'],'مخزون;جرد;مخزن;inventory;stock;warehouse;lager'],
['booking',['Bookings and appointments','حجوزات ومواعيد','Réservations','Buchungen'],'حجز;حجوزات;مواعيد;booking;bookings;reservation;appointment;rendez vous;termin'],
['ai',['AI / smart assistant','ذكاء اصطناعي / مساعد ذكي','IA / assistant intelligent','KI / intelligenter Assistent'],'ذكاء اصطناعي;شات بوت;بوت;ai;chatbot;gpt;machine learning;ia;ki'],
['integrations',['Integrations with other systems','ربط مع أنظمة أخرى','Intégrations','Integrationen'],'ربط;api;integration;sync;connect;integrations;integration'],
['3d',['3D / immersive visuals','ثلاثي الأبعاد','3D','3D'],'ثلاثي;3d;360;ar;vr'],
['search',['Search and filters','بحث وفلاتر','Recherche et filtres','Suche und Filter'],'بحث;فلتر;فلاتر;search;filter;filters;recherche;suche'],
['seo',['SEO / visibility on Google','ظهور في جوجل (SEO)','SEO','SEO'],'سيو;seo;محركات البحث;جوجل;google'],
['delivery',['Delivery and tracking','توصيل وتتبع','Livraison et suivi','Lieferung und Tracking'],'توصيل;شحن;تتبع;delivery;shipping;tracking;livraison;lieferung'],
['export',['Excel / PDF export','تصدير Excel / PDF','Export Excel / PDF','Excel- / PDF-Export'],'اكسل;pdf;تصدير;excel;export;csv'],
['security',['Security and privacy','أمان وخصوصية','Sécurité','Sicherheit'],'امان;حماية;خصوصية;security;secure;privacy;securite;sicherheit'],
['legacy',['Replaces an existing system','يستبدل نظامًا قائمًا','Remplace un système existant','Ersetzt ein bestehendes System'],'قديم;نقل;ترحيل;legacy;migrate;old system;existing system;ancien systeme;altes system']
].map(function(x){return{id:x[0],l:x[1],t:x[2].split(';').map(function(p){return stoks(p)}).filter(function(a){return a.length})}});
/* sector hints: id | [en, ar, fr, de] | terms */
var SEC=[
['healthcare',['Healthcare','الرعاية الصحية','Santé','Gesundheit'],'عيادة;طبيب;مستشفى;صيدلية;معمل;اسنان;clinic;doctor;hospital;pharmacy;dentist;medecin;arzt'],
['food',['Restaurants and food','المطاعم والأغذية','Restauration','Gastronomie'],'مطعم;كافيه;مطبخ;اكل;restaurant;cafe;food;kitchen;cuisine;essen'],
['education',['Education','التعليم','Éducation','Bildung'],'مدرسة;جامعة;معهد;طلاب;كورسات;school;university;students;courses;education;ecole;schule'],
['retail',['Retail and e-commerce','التجزئة والتجارة','Commerce','Handel'],'متجر;محل;ملابس;منتجات;shop;store;retail;fashion;clothes;magasin;laden'],
['realestate',['Real estate','العقارات','Immobilier','Immobilien'],'عقارات;شقق;اراضي;سمسار;real estate;apartments;property;immobilier;immobilien'],
['manufacturing',['Manufacturing and industry','الصناعة','Industrie','Industrie'],'مصنع;انتاج;صناعة;factory;manufacturing;production;usine;fabrik'],
['logistics',['Logistics and transport','اللوجستيات والنقل','Logistique','Logistik'],'شحن;نقل;مخازن;توصيل;logistics;transport;shipping;warehouse;fleet;logistique'],
['legal',['Legal','القانون','Juridique','Recht'],'محامي;محاماة;قانوني;law;lawyer;legal;avocat;anwalt'],
['travel',['Travel and tourism','السياحة','Tourisme','Tourismus'],'سياحة;رحلات;فندق;سفر;travel;tourism;hotel;trip;voyage;reise'],
['nonprofit',['Non-profit','العمل الخيري','Association','Gemeinnützig'],'جمعية;خيري;تبرعات;charity;ngo;nonprofit;donation;association'],
['beauty',['Beauty and wellness','التجميل والعناية','Beauté','Schönheit'],'صالون;تجميل;كوافير;سبا;salon;beauty;spa;barber;coiffeur'],
['fitness',['Sports and fitness','الرياضة واللياقة','Sport','Sport'],'جيم;رياضة;لياقة;نادي;gym;fitness;sports;club;salle'],
['finance',['Finance','المالية','Finance','Finanzen'],'بنك;تمويل;قروض;محاسبة;bank;finance;loans;accounting;banque;bank']
].map(function(x){return{id:x[0],l:x[1],t:x[2].split(';').map(function(p){return stoks(p)}).filter(function(a){return a.length})}});

/* a possible match with a score under this is treated as weak (custom request); the "what is it for" answer needs this many characters */
var CUTOP=3,CUMIN=20;
var INTENT={'websites-showcase':'showcase','ecommerce':'sell','booking-services':'bookings','platforms-systems':'operate','industry-systems':'operate','ai-data':'ai','studios-3d':'showcase','services-addons':'operate'};

/* ---------- index (built on first use, after the language pack has translated the catalogue) ---------- */
var IDX=null,IDXLANG=null;
function lang(){return window.LANG||'en'}
function build(){
 var T=(window.GW&&window.GW.T)||(CAT&&CAT.types)||[],byslug={};T.forEach(function(t){byslug[t.slug]=t});
 var df={},docs=[];
 LEX.forEach(function(line){
  var i=line.indexOf('|'),slug=line.slice(0,i),raw=line.slice(i+1).split(';'),ph=[];
  raw.forEach(function(p){var a=stoks(p);if(a.length)ph.push({a:a,raw:p})});
  var t=byslug[slug];if(!t)return;
  var set=new Set();ph.forEach(function(p){p.a.forEach(function(x){set.add(x)})});
  var nm=new Set(stoks((t.name||'')+' '+(t.desc||'')+' '+(t.core||[]).join(' ')));
  new Set([].concat(Array.from(set),Array.from(nm))).forEach(function(x){df[x]=(df[x]||0)+1});
  docs.push({slug:slug,t:t,ph:ph,nm:nm,set:set,cat:t.cat})});
 IDX={docs:docs,df:df,n:docs.length};IDXLANG=lang()}
function idx(){if(!IDX||IDXLANG!==lang()||(window.GW&&IDX.gw!==window.GW)){build();IDX.gw=window.GW}return IDX}
function wt(tok){var d=idx().df[tok]||1;return Math.max(.55,Math.min(1.5,1.65-d/14))}

/* ---------- ranking ---------- */
function hitTok(q,k,last){
 /* how well does query token q match keyword token k? 0 = no */
 if(q===k)return 1;
 if(AR.test(q)&&q.length>=4&&/^[يتنا]/.test(q)&&q.slice(1)===k)return .9;
 if(last&&q.length>=3&&k.indexOf(q)===0&&k.length-q.length<=3)return .5;
 if(q.length>=4&&k.length>=4&&(k.indexOf(q)===0||q.indexOf(k)===0)&&Math.min(q.length,k.length)/Math.max(q.length,k.length)>=.7)return .85;
 if(q.length>=5&&k.length>=5){var m=Math.max(q.length,k.length)>=9?2:1;if(lev(q,k,m)<=m)return .7}
 return 0}
function rank(text,opt){
 opt=opt||{};var ix=idx(),q=stoks(text),min=opt.min==null?1.2:opt.min,lim=opt.limit||8;
 if(!q.length)return[];
 var raw=toks(text).map(function(w){return{w:w,s:stem(w)}});
 var out=[];
 ix.docs.forEach(function(d){
  var s=0,why=[],ps=0,exact=false;
  d.ph.forEach(function(p){
   var tot=0,ok=true,used=[];
   p.a.forEach(function(k){var best=0,bq=-1;q.forEach(function(w,i){var h=hitTok(w,k,i===q.length-1&&opt.live);if(h>best){best=h;bq=i}});if(!best)ok=false;else{tot+=best*wt(k);used.push(bq)}});
   if(ok){if(p.a.length===1&&tot/p.a.length>=wt(p.a[0])*.69)exact=true;var v=(p.a.length>1?2.6+.9*(p.a.length-1):2.2)*(tot/p.a.length);s+=v;used.forEach(function(i){if(why.indexOf(i)<0)why.push(i)})}
   else if(p.a.length>1&&q.length<=2&&tot>0){var share=tot/p.a.length;if(share>=.3)ps+=1.1*tot;used.forEach(function(i){if(i>=0&&why.indexOf(i)<0)why.push(i)})}});
  s+=Math.min(ps,1.6);
  /* the service's own (translated) name and description */
  var nmHit=0;q.forEach(function(w,i){if(d.nm.has(w)){nmHit+=.8*wt(w);if(why.indexOf(i)<0)why.push(i)}else if(w.length>=5){d.nm.forEach(function(k){if(hitTok(w,k,false)>=.7){nmHit+=.35*wt(w)}})}});
  s+=Math.min(nmHit,2.4);
  if(s>=min)out.push({slug:d.slug,score:s,cat:d.cat,why:why,exact:exact})});
 out.sort(function(a,b){return b.score-a.score});
 /* keep what is close to the best, not a long tail */
 if(out.length){var top=out[0].score;out=out.filter(function(r){return r.score>=Math.max(min,top*.38)})}
 return out.slice(0,lim).map(function(r){return{slug:r.slug,score:r.score,cat:r.cat,exact:r.exact,why:r.why.sort(function(a,b){return a-b}).map(function(i){return q[i]}).filter(function(v,i,a){return a.indexOf(v)===i})}})}

/* map stemmed query words back to the words the visitor typed */
function showWords(text,stems){
 var seen={},out=[];toks(text).forEach(function(w){var s=stem(w);if(stems.indexOf(s)>=0&&!seen[s]){seen[s]=1;out.push(w)}});return out}

/* ---------- full analysis of a free-text request ---------- */
function present(list,text){
 var found=[];list.forEach(function(x){
  var best=0;x.t.forEach(function(ph){var q=stoks(text);var hit=ph.every(function(k){return q.some(function(w){return hitTok(w,k,false)>=.85})});if(hit)best=Math.max(best,ph.length)});
  if(best)found.push(x)});return found}
function analyze(text){
 text=String(text||'').trim();var L=lang(),li=L==='ar'?1:L==='fr'?2:L==='de'?3:0;
 var q=stoks(text),res=rank(text,{limit:5,min:1.4}),top=res[0]?res[0].score:0;
 /* "possible" needs more than one weak signal: two matched words, or one exact word. Words about things we do not build (space, rockets...) never give a weak match. */
 var t0=res[0],weak=!t0||!(t0.exact||t0.why.length>=2),odd=toks(text).some(function(w){return ODD.has(w)||ODD.has(stem(w))});
 var level=!q.length?'empty':top>=4.2?'strong':(top>=2.4&&!weak&&!odd)?'possible':'none';
 /* custom request: not one of the ready-made services (nothing close, or only a weak match). Strong matches stay normal even if a word like "rocket" appears. */
 var custom=level==='none'||(level==='possible'&&top<CUTOP);
 var picks=res.filter(function(r,i){return i===0||r.score>=top*.45}).slice(0,3);
 var sig=present(SIG,text),sec=present(SEC,text);
 /* a service already named by a detail does not need repeating */
 var intents={};picks.forEach(function(r){var k=INTENT[r.cat];if(k)intents[k]=(intents[k]||0)+r.score});
 var intent=Object.keys(intents).sort(function(a,b){return intents[b]-intents[a]})[0]||'';
 var words=q.length;
 return{text:text,level:level,custom:custom,words:words,res:res,picks:picks,sig:sig,sec:sec,intent:intent,li:li,lang:L,
  cover:function(r){return showWords(text,r.why)}}}

/* ---------- the note that goes into the brief (English, for the team) ---------- */
var NOTE_RE=/\n*\u2014 Assistant note[\s\S]*$/;
function stripNote(s){return String(s||'').replace(NOTE_RE,'').replace(/\s+$/,'')}
function noteBlock(a,chosen){
 var l=['\u2014 Assistant note (automatic, please review) \u2014'];
 if(a.sig.length)l.push('Details mentioned: '+a.sig.map(function(x){return x.l[0]}).join(', '));
 if(a.sec.length)l.push('Sector hint: '+a.sec.map(function(x){return x.l[0]}).join(', '));
 var pk=(chosen&&chosen.length?chosen:a.picks.map(function(p){return p.slug}));
 if(pk.length)l.push('Closest services: '+pk.map(function(s){var r=a.res.filter(function(x){return x.slug===s})[0];return (EN[s]||s)+(r?(r.score>=4.2?' (strong match)':' (possible match)'):' (picked by the visitor)')}).join('; '));
 l.push('Outside the ready-made services: '+(a.custom?'yes, the visitor answered the custom-request questions (see Custom request)':a.level==='strong'?'probably not':a.level==='possible'?'unclear, please check':'yes, written as the visitor described it'));
 l.push('Language of the request: '+a.lang);
 return l.join('\n')}

/* ---------- visitor-facing strings ---------- */
var S={
 en:{h:'Start by describing what you need',p:'Write it in your own words, in any language. Our assistant reads it, suggests the closest services and puts a clear summary in your brief. It runs in your browser and is free.',ph:'Example: I run a clinic and want patients to book online and pay, with reminders on WhatsApp',run:'Understand my request',again:'Analyse again',ex:'Try an example',exs:['I have a clinic and want patients to book and pay online, with WhatsApp reminders','I need to follow up my sales team and customers in one place and see reports','I want to sell handmade products online and ship to several countries'],
  short:'Please write a little more, one or two sentences are enough.',
  gotH:'This is how we understood your request',closeH:'Closest services',closeP:'Tick the ones you want in your brief. You can change them later.',strong:'Strong match',possible:'Possible match',because:'You mentioned',detH:'Details we noticed',secH:'Sector',
  noneH:'Your request is a bit different from our ready-made services',noneP:'That is fine. We will write it in your brief exactly as you described it, and our team will read it and reply. You can still tick a service below if one is close.',
  possibleP:'We are not fully sure. Please check the services below, or add a few more words.',
  use:'Use this in my brief',used:'Added to your brief. You can edit the text below at any time.',unsureHint:'Tip: if you are not sure, you can also just continue. We review every brief and reply within 24 hours.',
  priv:'Analysed instantly in your browser. Nothing is sent until you send your brief, and our team reviews everything.',
  sr:'Closest to your search',srNone:'Nothing matches that exactly.',srNoneP:'Describe it to the assistant above and we will match it for you, or clear the search to browse everything.',srAsk:'Describe it to the assistant',srClear:'Clear search',browse:'Browse all types',selected:'selected',count:'{n} types',
  sp:'Search by name or by what you need, for example CRM, bookings, online shop',noteHead:'Your own words',
  cuP:'This is not one of our ready-made services, so we will treat it as a custom project. To brief our team well, please answer these 3 short questions. We keep your answers as one clear custom request.',cuQ1:'What is it for? What should it do for you or your users?',cuQ1ph:'Example: a mobile app to schedule and track our fleet of delivery drones',cuQ2:'Who will use it?',cuQ2ph:'Example: our dispatchers and about 50 pilots',cuQ3:'Is there a similar site or app we can look at? (optional)',cuQ3ph:'A name or a link',cuNeed:'Please tell us in a few words what it is for (at least 20 characters). Without it our team cannot price or plan a custom request.',cuPicsV:'Pictures help a lot: a sketch, a screenshot of a similar app, your logo. You can add up to 6 pictures and 1 logo. They are uploaded after you send your brief.',cuPicsC:'Pictures help a lot: a sketch, a screenshot of a similar app, your logo. You can add up to 6 pictures and 1 logo. They are uploaded as soon as you choose them.',cuPicBtn:'Add pictures',cuUse:'Add this to my brief',cuWeak:'If one of these is close, you can tick it too (optional).'},
 ar:{h:'ابدأ بوصف ما تحتاجه',p:'اكتب طلبك بكلماتك الخاصة وبأي لغة. يقرأ المساعد كلامك ويقترح أقرب الخدمات ويضع في موجزك ملخصًا واضحًا. يعمل داخل متصفحك وبالمجان.',ph:'مثال: لدي عيادة وأريد أن يحجز المرضى ويدفعوا إلكترونيًا مع تذكير عبر واتساب',run:'افهم طلبي',again:'حلّل مرة أخرى',ex:'جرّب مثالًا',exs:['لدي عيادة وأريد أن يحجز المرضى ويدفعوا إلكترونيًا مع تذكير عبر واتساب','أحتاج إلى متابعة فريق المبيعات والعملاء في مكان واحد مع تقارير','أريد بيع منتجات يدوية عبر الإنترنت والشحن إلى عدة دول'],
  short:'من فضلك اكتب قليلًا أكثر، جملة أو جملتان تكفيان.',
  gotH:'هكذا فهمنا طلبك',closeH:'أقرب الخدمات',closeP:'حدّد ما تريده ضمن موجزك. ويمكنك تغييره لاحقًا.',strong:'تطابق قوي',possible:'تطابق محتمل',because:'ذكرتَ',detH:'تفاصيل لاحظناها',secH:'المجال',
  noneH:'طلبك مختلف قليلًا عن خدماتنا الجاهزة',noneP:'لا بأس. سنكتبه في موجزك كما وصفتَه تمامًا، وسيقرؤه فريقنا ويرد عليك. ويمكنك مع ذلك تحديد خدمة قريبة أدناه إن وُجدت.',
  possibleP:'لسنا متأكدين تمامًا. راجع الخدمات أدناه، أو أضف بضع كلمات.',
  use:'استخدم هذا في موجزي',used:'أُضيف إلى موجزك. ويمكنك تعديل النص أدناه في أي وقت.',unsureHint:'نصيحة: إن لم تكن متأكدًا يمكنك المتابعة مباشرة. نراجع كل موجز ونردّ خلال 24 ساعة.',
  priv:'تحليل فوري داخل متصفحك. لا يُرسل شيء قبل أن ترسل موجزك، ويراجع فريقنا كل شيء.',
  sr:'الأقرب إلى بحثك',srNone:'لا يوجد ما يطابق ذلك تمامًا.',srNoneP:'صِف طلبك للمساعد بالأعلى وسنبحث لك عن الأنسب، أو امسح البحث لتتصفح كل الأنواع.',srAsk:'صِف طلبك للمساعد',srClear:'مسح البحث',browse:'تصفّح كل الأنواع',selected:'محدد',count:'{n} أنواع',
  sp:'ابحث بالاسم أو بما تحتاجه، مثل CRM أو حجوزات أو متجر إلكتروني',noteHead:'كلماتك أنت',
  cuP:'هذا ليس من خدماتنا الجاهزة، لذلك سنتعامل معه كمشروع مخصص. حتى يفهمه فريقنا جيدًا، أجب عن هذه الأسئلة الثلاثة القصيرة. نحفظ إجاباتك في طلب مخصص واحد واضح.',cuQ1:'ما الغرض منه؟ وماذا يجب أن يفعل لك أو لمستخدميك؟',cuQ1ph:'مثال: تطبيق جوال لجدولة وتتبع أسطول طائرات التوصيل المسيّرة',cuQ2:'من سيستخدمه؟',cuQ2ph:'مثال: موظفو التشغيل وحوالي 50 طيارًا',cuQ3:'هل هناك موقع أو تطبيق مشابه يمكننا الاطلاع عليه؟ (اختياري)',cuQ3ph:'اسم أو رابط',cuNeed:'من فضلك اكتب في بضع كلمات الغرض منه (20 حرفًا على الأقل). بدون ذلك لا يستطيع فريقنا تسعير الطلب المخصص أو التخطيط له.',cuPicsV:'الصور تفيد كثيرًا: رسم تقريبي أو لقطة شاشة لتطبيق مشابه أو شعارك. يمكنك إضافة حتى 6 صور وشعار واحد. تُرفع بعد أن ترسل موجزك.',cuPicsC:'الصور تفيد كثيرًا: رسم تقريبي أو لقطة شاشة لتطبيق مشابه أو شعارك. يمكنك إضافة حتى 6 صور وشعار واحد. تُرفع فور اختيارك لها.',cuPicBtn:'أضف صورًا',cuUse:'أضف هذا إلى موجزي',cuWeak:'إن كانت إحدى هذه الخدمات قريبة فيمكنك تحديدها أيضًا (اختياري).'},
 fr:{h:'Commencez par décrire votre besoin',p:'Écrivez avec vos propres mots, dans n\u2019importe quelle langue. Notre assistant lit votre texte, propose les services les plus proches et place un résumé clair dans votre brief. Il fonctionne dans votre navigateur, gratuitement.',ph:'Exemple : j\u2019ai un cabinet et je veux que les patients réservent et paient en ligne, avec des rappels WhatsApp',run:'Comprendre ma demande',again:'Analyser à nouveau',ex:'Essayer un exemple',exs:['J\u2019ai un cabinet et je veux que les patients réservent et paient en ligne, avec des rappels WhatsApp','Je dois suivre mon équipe commerciale et mes clients au même endroit avec des rapports','Je veux vendre des produits artisanaux en ligne et expédier dans plusieurs pays'],
  short:'Merci d\u2019écrire un peu plus, une ou deux phrases suffisent.',
  gotH:'Voici comment nous avons compris votre demande',closeH:'Services les plus proches',closeP:'Cochez ceux que vous voulez dans votre brief. Vous pourrez les modifier plus tard.',strong:'Correspondance forte',possible:'Correspondance possible',because:'Vous avez mentionné',detH:'Détails repérés',secH:'Secteur',
  noneH:'Votre demande sort un peu de nos services prêts à l\u2019emploi',noneP:'Pas de souci. Nous l\u2019écrirons dans votre brief exactement comme vous l\u2019avez décrite, et notre équipe vous répondra. Vous pouvez cocher un service proche ci-dessous.',
  possibleP:'Nous ne sommes pas tout à fait sûrs. Vérifiez les services ci-dessous ou ajoutez quelques mots.',
  use:'Utiliser dans mon brief',used:'Ajouté à votre brief. Vous pouvez modifier le texte ci-dessous à tout moment.',unsureHint:'Astuce : si vous hésitez, vous pouvez simplement continuer. Nous examinons chaque brief et répondons sous 24 heures.',
  priv:'Analyse instantanée dans votre navigateur. Rien n\u2019est envoyé avant l\u2019envoi de votre brief, et notre équipe relit tout.',
  sr:'Le plus proche de votre recherche',srNone:'Rien ne correspond exactement.',srNoneP:'Décrivez votre besoin à l\u2019assistant ci-dessus, ou effacez la recherche pour tout parcourir.',srAsk:'Décrire à l\u2019assistant',srClear:'Effacer la recherche',browse:'Parcourir tous les types',selected:'sélectionné',count:'{n} types',
  sp:'Cherchez par nom ou par besoin, par exemple CRM, réservations, boutique en ligne',noteHead:'Vos propres mots',
  cuP:'Ce n\u2019est pas l\u2019un de nos services prêts à l\u2019emploi, nous le traiterons donc comme un projet sur mesure. Pour bien informer notre équipe, répondez à ces 3 courtes questions. Nous gardons vos réponses sous la forme d\u2019une demande sur mesure claire.',cuQ1:'À quoi sert-il\u00a0? Que doit-il faire pour vous ou vos utilisateurs\u00a0?',cuQ1ph:'Exemple\u00a0: une application mobile pour planifier et suivre notre flotte de drones de livraison',cuQ2:'Qui l\u2019utilisera-t-il\u00a0?',cuQ2ph:'Exemple\u00a0: nos régulateurs et une cinquantaine de pilotes',cuQ3:'Existe-t-il un site ou une application similaire que nous pouvons consulter\u00a0? (facultatif)',cuQ3ph:'Un nom ou un lien',cuNeed:'Dites-nous en quelques mots à quoi il sert (20 caractères au minimum). Sans cela, notre équipe ne peut ni chiffrer ni planifier une demande sur mesure.',cuPicsV:'Les images aident beaucoup\u00a0: un croquis, une capture d\u2019écran d\u2019une application similaire, votre logo. Vous pouvez ajouter jusqu\u2019à 6 images et 1 logo. Elles sont envoyées après l\u2019envoi de votre brief.',cuPicsC:'Les images aident beaucoup\u00a0: un croquis, une capture d\u2019écran d\u2019une application similaire, votre logo. Vous pouvez ajouter jusqu\u2019à 6 images et 1 logo. Elles sont envoyées dès que vous les choisissez.',cuPicBtn:'Ajouter des images',cuUse:'Ajouter à mon brief',cuWeak:'Si l\u2019un de ces services s\u2019en approche, vous pouvez aussi le cocher (facultatif).'},
 de:{h:'Beginnen Sie mit einer Beschreibung Ihres Bedarfs',p:'Schreiben Sie in eigenen Worten, in jeder Sprache. Unser Assistent liest Ihren Text, schlägt die passendsten Leistungen vor und legt eine klare Zusammenfassung in Ihr Briefing. Er läuft in Ihrem Browser und ist kostenlos.',ph:'Beispiel: Ich habe eine Praxis und möchte, dass Patienten online buchen und bezahlen, mit WhatsApp-Erinnerungen',run:'Meine Anfrage verstehen',again:'Erneut analysieren',ex:'Beispiel ausprobieren',exs:['Ich habe eine Praxis und möchte, dass Patienten online buchen und bezahlen, mit WhatsApp-Erinnerungen','Ich muss mein Vertriebsteam und meine Kunden an einem Ort verfolgen und Berichte sehen','Ich möchte handgemachte Produkte online verkaufen und in mehrere Länder versenden'],
  short:'Bitte schreiben Sie etwas mehr, ein bis zwei Sätze genügen.',
  gotH:'So haben wir Ihre Anfrage verstanden',closeH:'Passendste Leistungen',closeP:'Wählen Sie, was in Ihr Briefing soll. Sie können es später ändern.',strong:'Starke Übereinstimmung',possible:'Mögliche Übereinstimmung',because:'Sie haben erwähnt',detH:'Erkannte Details',secH:'Branche',
  noneH:'Ihre Anfrage weicht etwas von unseren fertigen Leistungen ab',noneP:'Kein Problem. Wir schreiben sie genau so in Ihr Briefing, wie Sie sie beschrieben haben, und unser Team liest sie und antwortet. Sie können unten trotzdem eine ähnliche Leistung wählen.',
  possibleP:'Wir sind nicht ganz sicher. Prüfen Sie die Leistungen unten oder ergänzen Sie ein paar Worte.',
  use:'In mein Briefing übernehmen',used:'Zu Ihrem Briefing hinzugefügt. Sie können den Text unten jederzeit bearbeiten.',unsureHint:'Tipp: Wenn Sie unsicher sind, machen Sie einfach weiter. Wir prüfen jedes Briefing und antworten innerhalb von 24 Stunden.',
  priv:'Sofortige Analyse in Ihrem Browser. Nichts wird gesendet, bevor Sie Ihr Briefing absenden, und unser Team prüft alles.',
  sr:'Am nächsten an Ihrer Suche',srNone:'Nichts passt genau.',srNoneP:'Beschreiben Sie es dem Assistenten oben, oder löschen Sie die Suche, um alles zu durchsuchen.',srAsk:'Dem Assistenten beschreiben',srClear:'Suche löschen',browse:'Alle Arten durchsuchen',selected:'gewählt',count:'{n} Arten',
  sp:'Suchen Sie nach Namen oder Bedarf, z. B. CRM, Buchungen, Onlineshop',noteHead:'Ihre eigenen Worte',
  cuP:'Das ist keine unserer fertigen Leistungen, deshalb behandeln wir es als individuelles Projekt. Damit unser Team es gut versteht, beantworten Sie bitte diese 3 kurzen Fragen. Wir halten Ihre Antworten als eine klare individuelle Anfrage fest.',cuQ1:'Wofür ist es gedacht? Was soll es für Sie oder Ihre Nutzer leisten?',cuQ1ph:'Beispiel: eine mobile App, um unsere Lieferdrohnen-Flotte zu planen und zu verfolgen',cuQ2:'Wer wird es nutzen?',cuQ2ph:'Beispiel: unsere Disponenten und etwa 50 Piloten',cuQ3:'Gibt es eine ähnliche Website oder App, die wir uns ansehen können? (optional)',cuQ3ph:'Ein Name oder ein Link',cuNeed:'Bitte beschreiben Sie in ein paar Worten, wofür es gedacht ist (mindestens 20 Zeichen). Ohne diese Angabe kann unser Team eine individuelle Anfrage weder kalkulieren noch planen.',cuPicsV:'Bilder helfen sehr: eine Skizze, ein Screenshot einer ähnlichen App, Ihr Logo. Sie können bis zu 6 Bilder und 1 Logo hinzufügen. Sie werden hochgeladen, nachdem Sie Ihr Briefing absenden.',cuPicsC:'Bilder helfen sehr: eine Skizze, ein Screenshot einer ähnlichen App, Ihr Logo. Sie können bis zu 6 Bilder und 1 Logo hinzufügen. Sie werden hochgeladen, sobald Sie sie auswählen.',cuPicBtn:'Bilder hinzufügen',cuUse:'Zu meinem Briefing hinzufügen',cuWeak:'Wenn eine dieser Leistungen nah dran ist, können Sie sie zusätzlich wählen (optional).'}
};
function strings(){return S[lang()]||S.en}

window.CulmeraAssist={cuMin:CUMIN,en:function(slug){return EN[slug]||slug},norm:norm,rank:rank,analyze:analyze,strings:strings,noteBlock:noteBlock,stripNote:stripNote,intentOf:function(cat){return INTENT[cat]||''},lang:lang,_lev:lev,_stoks:stoks};
})();
