INTIFAAC SCHOOL MANAGEMENT SYSTEM – FRONTEND STARTER V1

Mashruucan waa Frontend cusub oo ku xirmaya Supabase project-ka cusub:
https://wcqkjipgowevyuuvhban.supabase.co

FAYLASHAN
- index.html      Bogga app-ka
- app.js          Login, dashboard, school switching, data views, staff invitation
- config.js      Supabase Project URL iyo public Publishable/Anon Key
- styles.css     Naqshadda desktop iyo mobile

KA HOR ISTICMAALKA
1. Fur config.js.
2. SUPABASE_URL hore ayuu ugu qoran yahay project-ka cusub.
3. Ku beddel PASTE_YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY_HERE public Publishable Key ama anon key-ga Supabase project-ka cusub.
4. HA GELIN SUPABASE_SERVICE_ROLE_KEY, password, ama access token gudaha config.js. Faylkan browser-ka ayuu u muuqanayaa.

GITHUB PAGES
1. Fur repository-ga GitHub ee mashruuca cusub.
2. Upload garee dhammaan faylashan (index.html, app.js, config.js, styles.css, README-SO.txt).
3. Samee Commit changes.
4. Settings → Pages ka dooro deploy from branch, branch main, folder /(root), kadib Save.
5. Fur linkiga GitHub Pages marka uu diyaar noqdo.

WAXA V1 SAMEEYO
- Login / Logout iyadoo la adeegsanayo Supabase Auth.
- Soo hel profile iyo school memberships.
- Super Admin wuxuu arki karaa schools-ka firfircoon; xubnaha kale waxay arkaan dugsiyada membership-kooda.
- School switcher si dugsiyada loo kala doorto.
- Dashboard kooban oo tirinaya students, staff, classes, invoices iyadoo RLS la ixtiraamayo.
- Liis-akhris (read-only) ee miisaska maamulka ee ku jira app-ka.
- Casuumad shaqaale oo wacaysa Edge Function-ka staff-invitation iyadoo la dirayo session access token-ka si toos ah; token-ka laguma kaydiyo file.

XADKA NOOCAAN
Tani waa aasaaska Frontend-ka V1, ma aha dhammaan CRUD workflows-ka. Diiwaangelinta/tafatirka ardayda, xaadirinta, imtixaannada, lacagaha, maktabadda iyo dejimaha waxaa loo dhammaystirayaa modules gooni-gooni ah marka la xaqiijiyo schema-yada iyo rukhsadaha. Ha u qaadan in modules-kan oo dhan ay hadda leeyihiin foomam wax-ku-qoris.

AMMAANKA
- Supabase RLS ayaa ah xadka amniga dhabta ah; qarin menu-ga keliya amni ma aha.
- Service Role Key waligiis ha gelin Frontend-ka.
- Shaqaalaha waxaa casuumaya Edge Function-ka staff-invitation; email SMTP/Auth settings waa inay diyaar yihiin.
- CORS-ka Edge Function-ka waxaa hadda loo dejiyey wildcard; xaddid domain-ka ka hor production.
- Marka hore ku tijaabi akoon iyo xog tijaabo ah; ha gelin xogta ardayda dhabta ah ilaa tijaabada la xaqiijiyo.
