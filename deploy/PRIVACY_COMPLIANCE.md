# Protecția datelor și marketing — XTyres

Analiză și implementare: 27 noiembrie 2026. Versiunea curentă a informărilor: `2026-12-17.1`.

## Cadrul verificat

Legea nr. 195 din 25.07.2024 privind protecția datelor cu caracter personal a intrat în vigoare la **23 august 2026**. Nu este o lege adoptată în august 2026. CNPDCP confirmă înlocuirea Legii nr. 133/2011 și aplicarea cadrului nou.

Surse:

- [Lista oficială a legilor — CNPDCP](https://datepersonale.md/legislation/national-legislation/legi/).
- [Legea nr. 195/2024 — Registrul de stat al actelor juridice](https://www.legis.md/cautare/getResults?doc_id=144681&lang=ro). Registrul a răspuns cu HTTP 403 la verificarea automată; consultați forma consolidată la validarea juridică finală.
- [Îndrumările CNPDCP pentru Legea nr. 195/2024](https://datepersonale.md/indrumari-explicatii-in-vederea-aplicarii-corecte-a-legii-nr-195-2024-privind-protectia-datelor-cu-caracter-personal/).
- [Recomandările CNPDCP pentru platforme online: contract și marketing distinct](https://datepersonale.md/wp-content/uploads/2026/03/RECOMANDARE.pdf). Documentul anterior intrării în vigoare a legii noi explică separarea scopurilor; nu este folosit ca dovadă că legea veche ar mai fi aplicabilă.
- [Întrebări frecvente actuale — CNPDCP](https://datepersonale.md/about/faq/).
- [Plângeri și petiții — CNPDCP](https://datepersonale.md/about/plingeri-si-petitii/).
- [Comunicări comerciale și art. 22 din Legea nr. 284/2004 — Direcția comerț Chișinău](https://comert.chisinau.md/informatii-utile/comertul-electronic/comertul-electronic/).

Operator: **CODRU CREATIV S.R.L., IDNO 1011600019122**, MD-6801, Republica Moldova, or. Ialoveni, str. Fructelor 49. IDNO și sediul provin din captura furnizată de proprietar; denumirea a fost corelată cu [evidența publică](https://overit.md/en/company/1011600019122/) și [lista TVA publicată pe dataset.gov.md](https://dataset.gov.md/resources/2019-01/Lista%20persoanelor%20inregistrate%20subiect%20al%20impunerii%20TVA%2031.12.2018.pdf). Contactul `info@xtyres.md` exista în proiect; trebuie confirmat că este monitorizat pentru cereri.

## Modificări implementate

| Problemă găsită | Măsură implementată |
| --- | --- |
| Analytics, GTM, Jivo și Maps se încărcau înainte de alegere | Eliminate încărcările din HTML, inclusiv GTM noscript. Analytics, publicitatea GTM/Meta și Maps necesită activare de către operator și acord separat al vizitatorului. JivoChat a fost restabilit cu încărcare automată la cererea expresă a proprietarului din 4 decembrie 2026, independent de acordul pentru celelalte servicii; GTM/Pixel necesită acord separat pentru publicitate și corectarea containerului înainte de activare. |
| Fonturi descărcate direct de la Google | Inter și Montserrat sunt incluse în build și servite local. |
| Lipseau politicile publice | `/confidentialitate`, `/cookies`, legături în footer și lângă colectarea datelor, în română și rusă. |
| Nu exista dovada acordului pentru servicii opționale | Înregistrare pe server: versiune, limbă, alegeri separate și timp. Fără IP, user-agent sau asociere la comandă. Erorile de salvare nu activează servicii. |
| Lipseau preferințele revocabile | Alegeri nebifate implicit, refuz și acceptare cu aceeași accesibilitate, modificare din footer, expirare la 180 zile, revocare în celelalte taburi prin storage event și oprire prin reîncărcare. |
| Datele comenzii puteau fi confundate cu marketingul | Informare pe temei contractual, fără căsuță obligatorie de „consimțământ pentru toate datele”. Informarea prezentată este versionată în comandă. |
| SMS/apeluri/mesagerie fără evidență separată în proiect | Patru acorduri distincte: SMS, telefon, WhatsApp, Viber. Nicio abonare pentru căsuțe nebifate; nicio deducere a acordului din comenzile vechi. |
| Nu exista mecanism de retragere | Token secret pe canal, pagină publică de retragere cu acțiune explicită, linkuri în confirmare și în admin. Tokenul stă în fragmentul URL, se elimină din adresă și nu este trimis în query către server. Adminul poate înregistra retragerea primită prin telefon/e-mail. |
| Marketingul nu avea expirare/limitare | Abonamente eligibile numai dacă nu sunt retrase și nu au expirat. Telefon criptat; la retragere este eliminat din abonament, fără ștergerea documentelor comenzii. |
| Notificări Telegram | La 17 decembrie 2026, la cererea expresă a proprietarului, a fost restabilit formatul complet: referință, client, telefon, e-mail opțional, adresă, plată, produse, cantități, total, limbă și nota opțională. Informarea publică în română și rusă descrie transmiterea către grupul de lucru. Comenzile lungi sunt împărțite în mesaje care respectă limita Telegram. |
| Configurare Telegram | Tokenul și chatul originale au fost restabilite în cod, conform solicitării proprietarului; pot fi suprascrise prin variabile de mediu. Testele folosesc credentiale fictive și nu trimit notificări reale. |
| Formular local de recenzii colecta e-mail inutil și prezenta exemple ca recenzii | Eliminat e-mailul și exemplele fictive; funcția este identificată ca previzualizare locală nepublicată. |

Nu sunt implementate trimiteri de campanii și nu au fost expediate mesaje. Proprietarul a confirmat că trimiterile sunt manuale. Registrul din admin oferă verificarea numărului, starea fiecărui canal, linkurile de dezabonare și retragerea de către angajat; nu este necesar un adaptor de campanii automat pentru fluxul actual.

## Lansare tehnică

1. Faceți backup al bazei de date și publicați backendul și frontendul coordonat. Backendul nou respinge comenzile care nu includ versiunea actuală a informării.
2. Numai la prima inițializare, dacă nu există niciun administrator în baza de date, configurați explicit `ADMIN_EMAIL` și o parolă unică de minimum 16 caractere în `ADMIN_PASSWORD`. La restart, un administrator existent este păstrat fără validarea sau rescrierea credențialelor inițiale. Seederul nu mai creează conturi cu parola implicită `password`; verificați și resetați separat orice cont vechi care o folosea. Backend: instalați dependențele, păstrați cheia `APP_KEY` existentă și executați `php artisan migrate --force`. Nu generați o cheie nouă peste una existentă. Telefoanele/tokenurile de marketing sunt criptate cu cheia aplicației; și HMAC-ul de identificare folosește această cheie. Rotația necesită migrarea hashurilor și strategia Laravel de chei anterioare.
3. Verificați `PRIVACY_CONTACT_EMAIL` și `FRONTEND_URL=https://xtyres.md` (fără un frontend_url corect, linkurile de dezabonare din admin sunt greșite). Denumirea, IDNO și sediul pot fi suprascrise prin `PRIVACY_CONTROLLER_NAME`, `PRIVACY_CONTROLLER_IDNO`, `PRIVACY_CONTROLLER_ADDRESS`.
4. Lăsați `PRIVACY_ANALYTICS_ENABLED=false`, `PRIVACY_MAPS_ENABLED=false`, `PRIVACY_ADVERTISING_ENABLED=false` până la verificările furnizorilor de mai jos. Site-ul și comenzile funcționează cu aceste valori. Acordul utilizatorului nu substituie contractele sau garanțiile pentru transferuri.
5. Conform solicitării proprietarului, Telegram folosește implicit tokenul și chatul originale din `config/services.php`, iar notificările sunt active. `TELEGRAM_NOTIFICATIONS_ENABLED=false` le poate opri; `TELEGRAM_BOT_TOKEN` și `TELEGRAM_CHAT_ID` pot suprascrie valorile din cod. Nu setați aceste două variabile la valori goale dacă doriți valorile implicite. Mesajele conțin datele complete ale comenzii, conform solicitării proprietarului din 17 decembrie 2026 și informării publice actualizate.
6. Publicați buildurile: `npm ci && npm run build` în fiecare aplicație. Frontendul trebuie să aibă `VITE_API_BASE_URL=https://<domeniul-api>/api/storefront`. Actualizați cache-ul Laravel cu configurația de producție. Folosiți HTTPS, `APP_DEBUG=false`, cookie de sesiune `Secure`, acces administrativ individual și autentificare cu doi factori.
7. Activați schedulerul Laravel în infrastructură (`php artisan schedule:run` în fiecare minut). Verificați întâi `php artisan privacy:prune` — doar raportare; `privacy:prune --execute` aplică ștergerile. Jobul zilnic curăță preferințele și dovezile expirate și elimină telefonul abonamentelor expirate. Comenzile nu se șterg prin acest job.
8. Verificați separat site-ul public/CDN-ul: nicio injecție suplimentară Google/Jivo/Meta din hosting, proxy, vechiul WordPress sau extensii. Goliți cache-ul HTML vechi. Controlați și domeniile imaginilor din catalog dacă sunt încă găzduite la terți.

Pentru a activa Analytics după verificare: setați `PRIVACY_ANALYTICS_ENABLED=true`, dezactivați în proprietatea GA4 „Enhanced Measurement”, Google Signals, user-provided data, asocierea publicitară și colectarea automată a formularelor. Alegeți retenția minimă necesară în GA4. Implementarea trimite pagini fără query, fără referrer și exclude paginile de comandă/marketing din evenimentele manuale. Un script Google încărcat poate avea propriul comportament; verificarea setărilor furnizorului rămâne necesară. Nu reinserați GTM pentru a ocoli preferințele.

Pentru Maps: verificați Google ca destinatar și mecanismul transferurilor, apoi `PRIVACY_MAPS_ENABLED=true`. Până atunci există o adresă și un link extern; niciun iframe nu se încarcă automat.

## Publicitate Google și Facebook prin GTM

Proprietarul a confirmat că Meta Pixel este în Google Tag Manager. A fost inspectată configurația **publicată**, fără autentificare și fără executarea tagurilor sau transmiterea de conversii: [GTM-KG69WBS](https://www.googletagmanager.com/gtm.js?id=GTM-KG69WBS), versiunea 29. Conține 31 de taguri, Google Ads `AW-482688090`, Meta Pixel `426686611656391`, GA4 `G-MMQS953ZLE` și Universal Analytics `UA-181995852-1`. Tagurile GA4 din GTM dublează potențial integrarea directă a site-ului. În resursa publicată, tagurile HTML Meta nu au verificări suplimentare de consimțământ explicite.

Site-ul oferă acum trei alegeri independente: statistici, publicitate Google/Meta și hartă. Acordul pentru publicitate nu abonează persoana la SMS/apeluri/WhatsApp/Viber. Containerul GTM nu este încărcat înaintea acordului pentru publicitate și nici la refuz. Preferințele sunt transmise către Consent Mode v2 și către `window.xtyresConsent`. Versiunea informării a fost schimbată pentru a invalida alegerile vechi care nu acopereau publicitatea.

**Înainte de `PRIVACY_ADVERTISING_ENABLED=true`, administratorul contului GTM trebuie să publice modificările următoare. Aceste setări din cont nu au fost modificate de codul local.**

1. Creați un **Custom Template**, nu Custom HTML, cu codul din [gtm-consent-template.js](gtm-consent-template.js). Acordați numai citirea globalului `xtyresConsent` și accesul la cele patru tipuri de consimțământ menționate. Creați un tag din acest template pe **Consent Initialization – All Pages** și pe evenimentul **`xtyres_consent_update`**. Nu îi cereți consimțământ suplimentar: el stabilește starea locală și nu trimite date. Folosiți prioritate mare pe evenimentul de actualizare; nu declanșați alte taguri de măsurare direct pe acest eveniment.
2. În **Consent Overview**, verificați toate tagurile, inclusiv tagurile de setup și teardown. Pentru fiecare tag Meta HTML (ID-uri publicate 10, 11, 12, 13), Google Ads și Conversion Linker, impuneți **Require additional consent** pentru `ad_storage`, `ad_user_data`, `ad_personalization`. Nu este suficient „Not set” sau simplul comportament built-in. După refuz nu trebuie trimise nici pinguri fără cookie-uri.
3. Păstrați GA4 în integrarea directă a site-ului și opriți tagurile statistice GA4 duplicate din GTM (ID-uri 27, 34, 35, 37). Eliminați tagurile Universal Analytics și orice dependențe setup/teardown ale lor. Dacă ulterior mutați GA4 în GTM, modificați și site-ul pentru un singur proprietar al evenimentelor și cereți suplimentar `analytics_storage` pentru fiecare tag statistic. Nu folosiți acceptarea reclamelor ca acord implicit pentru statistici.
4. Opriți Automatic Advanced Matching și colectarea automată a datelor din formulare în Meta Events Manager, Enhanced Conversions în Google Ads și orice variabile care citesc numele, telefonul, e-mailul, adresa sau notele clientului. În versiunea inspectată Enhanced Conversions apărea dezactivat, dar setările contului și actualizările ulterioare trebuie controlate. Nu trimiteți `user_data`, liste de clienți sau copii ale câmpurilor de checkout.
5. Folosiți URL-uri fără date personale pentru taguri și eliminați referințele de comandă din parametrii trimiși. Site-ul păstrează de acum referința confirmării în history state, fără a o adăuga în URL. Trigger-ele vechi de purchase/formular/produs din containerul folosit anterior trebuie verificate pe noul storefront; nu presupuneți că se potrivesc automat noilor pagini și nu numărați plasarea comenzii neconfirmate ca plată efectuată.
6. Verificați cu Tag Assistant și un profil curat: refuz total, numai statistici, numai publicitate, acceptare combinată și retragere în două taburi. La „numai statistici” nu se încarcă GTM/Meta. La „numai publicitate” `analytics_storage` rămâne `denied`, iar GA4 este dezactivat. Nu validați conversiile cu date reale de clienți. Recontrolați setările după fiecare publicare a containerului.
7. Confirmați condițiile Google/Meta, rolurile și garanțiile transferurilor, configurați durata efectivă a cookie-urilor/audiențelor în conturi și actualizați inventarul public. Abia apoi activați flagul de publicitate și goliți cache-ul configurației. Campaniile Google/Facebook pot rula în continuare; măsurarea și remarketingul din site vor funcționa doar pentru vizitatorii care aleg categoria respectivă.

Documentație tehnică primară: [Google — Consent Mode](https://developers.google.com/tag-platform/security/guides/consent), [GTM — verificări suplimentare per tag](https://support.google.com/tagmanager/answer/10718549), [Google — oprirea trimiterii datelor Analytics](https://developers.google.com/tag-platform/security/guides/privacy). Template-ul folosește API-urile sincrone GTM `setDefaultConsentState` și `updateConsentState`, nu se bazează exclusiv pe ordinea unei cozi `gtag` pentru tagurile din container.

## Fluxul confirmat: trimiteri manuale

1. Deschideți **Admin → Marketing manual** (`/admin/marketing`). Introduceți numărul persoanei; căutarea normalizează formatele locale și internaționale și nu pune telefonul în URL.
2. Verificați înainte de fiecare mesaj/apel starea **Activ** pentru canalul folosit. „Fără acord”, „Retras” sau „Expirat” înseamnă că nu puteți trimite oferta pe acel canal. Nu există buton de abonare a persoanei de către angajat: un acord nu se inventează în admin.
3. Copiați adresa linkului personal de dezabonare din dreptul canalului și includeți-o în mesajul trimis manual. Exemplu: `XTyres / CODRU CREATIV S.R.L.: [oferta și condițiile]. Dezabonare: [linkul canalului]. Contact: info@xtyres.md`.
4. La orice răspuns de refuz sau opoziție verbală, apăsați imediat **Retrage acordul**. Clientul poate folosi și pagina publică; retragerea este comună pentru toți angajații care verifică registrul ulterior.
5. Verificați răspunsurile și registrul înainte de fiecare nouă trimitere. Ștergeți contactul din listele promoționale de pe telefoane; păstrați separat datele necesare comenzilor. Dezabonarea nu șterge automat conversațiile sau agenda dispozitivului.
6. Folosiți dispozitive/conturi de lucru cu acces controlat, fără sincronizare necontrolată a agendei personale și fără grupuri care dezvăluie reciproc numerele clienților. Documentați conturile WhatsApp/Viber și operatorul de telefonie folosite efectiv, destinatarii și transferurile lor.

## Reguli pentru fiecare campanie

- Lista comenzilor nu este o listă de marketing. Nu importați automat clienții anteriori ca abonați. Verificați separat dovezile vechi și excluderile existente la furnizori.
- În fluxul manual verificați registrul din admin imediat înainte de contactare. Pentru o viitoare automatizare, selectați contactele **imediat înainte de trimitere**, separat pe canal, prin `MarketingSubscription::eligible($channel)`. Refacerea verificării este obligatorie și la procesarea jobului, nu doar când a fost creată campania. Nu folosiți exporturi vechi pentru a ocoli o retragere ulterioară.
- Mesajul trebuie să identifice XTyres / CODRU CREATIV S.R.L., caracterul comercial și condițiile ofertei. Includeți linkul personal `https://xtyres.md/marketing-preferences#token=...` pentru canalul respectiv și o alternativă gratuită de contact. Pentru apeluri, operatorul prezintă scopul comercial și înregistrează imediat orice opoziție în admin.
- La WhatsApp/Viber, respectați și cerințele furnizorului: cont business, șabloane, scopuri aprobate și verificarea identității destinatarului. Consimțământul pentru SMS nu autorizează apeluri sau mesagerie.
- Pentru fluxul manual, angajații înregistrează imediat în admin refuzurile primite prin răspuns și verifică titularul numărului. Dacă se adaugă o platformă automată, implementați înainte de prima campanie sincronizarea bidirecțională a dezabonărilor și verificarea eligibilității la fiecare trimitere.
- Nu contactați o persoană dezabonată „pentru a-i cere din nou acordul” prin marketing nesolicitat. O nouă bifă explicită într-o comandă ulterioară poate fi o nouă manifestare de voință; o căsuță nebifată nu o reactivează.

## Păstrare și proceduri interne de finalizat

Termenele de 180/730/1460 zile pentru preferințe, marketing și dovezi sunt **alegeri interne implementate**, nu termene universale impuse de lege. Aprobarea lor și proporționalitatea aparțin operatorului. Dacă le modificați, actualizați atât codul/configurația, cât și informarea publică, versiunea și testele; arhivați textele vechi.

| Activitate | Date / temei | Destinatari și termen de completat de operator |
| --- | --- | --- |
| Comandă, livrare, garanții | Nume, telefon, adresă, e-mail opțional; contract | Identificați curierul și prestatorii reali, durata garanțiilor și termenelor de apărare a drepturilor. |
| Documente contabile/fiscale | Datele necesare; obligație legală | Contabilul și arhiva; stabiliți cu contabilul termenul exact pentru fiecare categorie de document. Nu ștergeți documente legal obligatorii la o simplă cerere. |
| Găzduire, jurnale și backup | Baza de date, IP-uri tehnice, copii; contract / interes legitim pentru securitate | Numele furnizorului, statele, subcontractanții, accesul, retenția exactă a logurilor și backupurilor și procedura de restaurare cu reaplicarea ștergerilor/opozițiilor. |
| Marketing | Telefon și acorduri separate; consimțământ | Trimiteri manuale confirmate: personalul autorizat, conturile/dispozitivele de lucru, operatorul de telefonie și serviciile WhatsApp/Viber, condiții, state, retrageri înregistrate în admin și verificarea titularului numărului. |
| Telegram | Datele complete ale comenzii, inclusiv contact și livrare | Grupul de lucru configurat; membrii grupului pot consulta notificările. |
| Google / Meta | Date tehnice | Decideți necesitatea, rolurile, contractele, mecanismul din cap. V și garanțiile înainte de activare; actualizați public destinatarii/statele concrete. |

Responsabilități care nu pot fi îndeplinite doar prin editarea site-ului:

- Numiți persoana care gestionează confidențialitatea și căsuța de e-mail. Documentați evaluarea obligației de a desemna un responsabil cu protecția datelor și, după caz, evaluarea impactului; numărul mic de angajați nu este singurul criteriu.
- Mențineți evidența activităților de prelucrare și contractele cu persoanele împuternicite, clauzele de confidențialitate și permisiunile personalului. Identificați efectiv furnizorii și transferurile, nu doar categoriile generale din pagină.
- Aprobați calendarul de retenție pentru comenzi, contabilitate, note, loguri, backupuri și sisteme externe. Politica publică folosește criteriile păstrării legale pentru comenzile al căror calendar nu era disponibil în proiect; înlocuiți-le cu termene concrete acolo unde le puteți determina.
- Pentru acces/rectificare/ștergere/portabilitate/restricționare: înregistrați cererea, data și termenul; verificați identitatea proporțional; căutați datele în comenzi, abonamente, mesagerie, contabilitate și backupuri; răspundeți de regulă în cel mult o lună, cu prelungirea motivată permisă de lege. Documentați eventualele excepții de la ștergere și informați destinatarii relevanți. Nu solicitați automat copii ale actelor.
- Pentru incidente: limitați accesul și conservați dovezile, documentați tipul de date/persoanele afectate și riscul, evaluați notificarea CNPDCP în 72 ore de la luarea la cunoștință și informarea persoanelor în caz de risc ridicat. Documentați și decizia de a nu notifica, dacă sunt îndeplinite condițiile legii.

## Verificare

Backend: `php artisan test --filter='PrivacyComplianceTest|StorefrontOrderTelegramNotificationTest'` cu o cheie de test și bază izolată. Testele verifică separarea canalelor, refuzul, versiunea informării, dovada în limba afișată, criptarea, expirarea, retragerea idempotentă, autorizarea admin și curățarea fără ștergerea comenzilor.

Frontend: `npm run build`, `npx tsc --noEmit`, `npm run lint`, `npm run test:privacy`. Pentru browser instalați Chromium cu `npx playwright install chromium`; alternativ setați `PLAYWRIGHT_CHROME_PATH` către Chrome local. Testele folosesc API-uri și răspunsuri externe simulate și nu transmit date către Google, Jivo sau clienți reali.

Aceste modificări acoperă mecanismele din proiect. Conformitatea operațională completă depinde și de completarea verificărilor documentate mai sus, de infrastructura publicată și de sistemele externe folosite de firmă.

## Restabilire JivoChat — 4 decembrie 2026

La solicitarea expresă a proprietarului, scriptul original `https://code.jivosite.com/widget/ulWIz34J7O` este din nou în `xtyres-frontend/index.html` și se încarcă automat, ca înainte. Nu există buton intermediar sau categorie separată pentru chat; preferințele pentru statistici, publicitate și hartă nu controlează Jivo. Curățarea cookie-urilor opționale nu mai șterge identificatorii chatului. Informarea publică descrie acest comportament; versiunea introdusă atunci a fost `2026-12-04.1`. Varianta anterioară `2026-11-27.2` este păstrată în Git, commit `7ffafb144039d4aafbdf23a866ad0b10148ba881`, fișierul `xtyres-frontend/src/pages/PrivacyPage.tsx`. Această restabilire nu reprezintă o verificare juridică a furnizorului. Publicați frontendul și backendul împreună, pentru aceeași versiune a informării; nu este necesară o migrare nouă pentru chat.


## Restabilire notificări Telegram complete — 17 decembrie 2026

La cererea expresă a proprietarului, comenzile noi includ din nou detaliile clientului și ale produselor direct în Telegram, în formatul anterior reducerii mesajelor la referința comenzii. Valorile sunt escapate pentru HTML, traducerea produselor folosește limba comenzii cu fallback la română, iar comenzile lungi sunt împărțite fără tăierea datelor. Salvarea comenzii rămâne independentă de succesul trimiterii. Această schimbare nu adaugă o coadă persistentă de retrimitere și nu modifică mesajele deja expediate.

Publicați backendul și frontendul împreună, reconstruiți frontendul și actualizați cache-ul de configurație Laravel: versiunea informării este `2026-12-17.1` în ambele aplicații. Nu este necesară o migrare nouă. Informarea anterioară `2026-12-04.1` este arhivată în Git, commit `eb2a49a`, fișierul `xtyres-frontend/src/pages/PrivacyPage.tsx`.
