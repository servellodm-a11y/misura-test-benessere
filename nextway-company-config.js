/* NEXTWAY company configuration.
 * Company-specific data lives here, not in the search engine.
 * Add only facts supported by current official company materials.
 */
(function(){
  const companies={
    zinzino:{
      id:'zinzino',
      name:'Zinzino',
      active:true,
      country:'Italia',
      language:'it',
      sector:['benessere','nutrizione','integrazione alimentare','vendita diretta'],
      positioning:'Progetto commerciale nel settore benessere e nutrizione. Le caratteristiche di prodotti, test e piano compensi devono essere ricavate esclusivamente dalla documentazione ufficiale aggiornata.',
      consultantChannels:{
        generalWellnessWebsite:{
          url:'https://misura-test-benessere.netlify.app',
          label:'Misura Test Benessere',
          role:'sito generale del metodo e del benessere',
          companyBranding:'neutro',
          use:'Primo punto di ingresso per persone interessate a misurazione, consapevolezza e benessere; non presentarlo come sito ufficiale Zinzino.'
        },
        zinzinoReplicaWebsite:{
          url:'https://www.zinzino.com/2017234122',
          label:'Sito replica personale Zinzino',
          role:'approfondimento personale su prodotti e proposta Zinzino',
          companyBranding:'Zinzino',
          use:'Condividerlo quando il contatto ha già manifestato interesse specifico per Zinzino, i suoi prodotti o la collaborazione.'
        }
      },
      searchModifiers:{
        customers:[
          ['omega 3','acidi grassi','benessere personalizzato'],
          ['BalanceTest','test acidi grassi','misurazione'],
          ['integrazione alimentare','omega-3','stile di vita']
        ],
        wellness_pro:[
          ['nutrizione','omega-3','educazione al benessere'],
          ['test acidi grassi','misurazione','consulenza nutrizionale'],
          ['benessere','integrazione alimentare','collaborazione professionale']
        ],
        wellness_networker:[
          ['network marketing wellness','vendita diretta benessere','nutrizione'],
          ['sviluppo team','wellness','integrazione alimentare'],
          ['collaborazione','network marketing','benessere']
        ],
        new_networker:[
          ['iniziare nel network marketing','wellness','formazione'],
          ['nuovo distributore','benessere','vendita diretta'],
          ['primi clienti','nutrizione','supporto commerciale']
        ],
        other_networker:[
          ['network marketing','benessere','nuovi progetti'],
          ['vendita diretta','wellness','collaborazione'],
          ['sviluppo team','nutrizione','business']
        ],
        exnetworker:[
          ['esperienza network marketing','benessere','nuovo progetto'],
          ['vendita diretta','nutrizione','collaborazione'],
          ['nuovo percorso professionale','wellness','formazione']
        ],
        entrepreneur:[
          ['imprenditore','benessere','partnership'],
          ['attività professionale','nutrizione','collaborazione'],
          ['sviluppo commerciale','wellness','nuovo progetto']
        ],
        side_income:[
          ['attività extra','benessere','vendita diretta'],
          ['lavoro part-time','wellness','progetto flessibile'],
          ['seconda attività','nutrizione','formazione']
        ],
        business_seeking:[
          ['attività imprenditoriale','wellness','vendita diretta'],
          ['nuovo progetto','benessere','business'],
          ['attività indipendente','nutrizione','formazione']
        ]
      },
      officialMaterials:{
        productCatalogue:{status:'presente_parziale_approvato',source:'Knowledge Base Zinzino Italia: Catalogo Premier Kit e indice Shop; catalogo orientativo, non listino completo. Scheda e checkout vanno verificati prima di ogni proposta.'},
        compensationPlan:{status:'presente_approvato_calcoli_disabilitati',source:'Piano Compensi Zinzino EU 2025, master 12/02/2025 e guida italiana; regole strutturate di riferimento. Simulazioni e calcoli automatici non abilitati.'},
        productTraining:{status:'presente_parziale_approvato',source:'Schede italiane ufficiali BalanceTest e BalanceOil+; non rappresentano la documentazione completa di tutti i prodotti.'},
        complianceGuidelines:{status:'presente_parziale',source:'Privacy e condizioni presenti; guardrail NEXTWAY attivi. Certificato GMP ancora pending/non estratto e policy complete da verificare.'},
        brandPresentation:{status:'non_rilevato',source:'Nessuna presentazione aziendale ufficiale aggiornata rilevata tra i documenti approvati del workspace.'}
      },
      knowledgeBase:{
        source:'nextway_knowledge_documents',
        workspaceKey:'zinzino-italia',
        marketCode:'IT',
        languageCode:'it',
        snapshotAt:'2026-12-15',
        selectionRule:'Usare solo documenti approval_status=approved ed extraction_status=extracted, coerenti con mercato e lingua. Il catalogo è orientativo; prezzo e disponibilità richiedono refresh della scheda e checkout.',
        documents:[
          {key:'customer_catalog',title:'Catalogo Premier Kit e stato validazione',topicKey:'customer_catalog',audience:'customer',marketCode:'IT',languageCode:'it',version:'2026-11-17',approvalStatus:'approved',extractionStatus:'extracted',scope:'indice parziale; non listino'},
          {key:'shop_index',title:'Shop Zinzino Italia — indice categorie e prodotti',topicKey:'customer_catalog',audience:'customer',marketCode:'IT',languageCode:'it',version:'2026-11-17',approvalStatus:'approved',extractionStatus:'extracted',scope:'indice orientativo; schede individuali necessarie'},
          {key:'customer_rewards',title:'Programma a premi Cliente',topicKey:'customer_rewards',audience:'customer',marketCode:'IT',languageCode:'it',version:'2026-11-17',approvalStatus:'approved',extractionStatus:'extracted',scope:'sintesi programma; requisiti da verificare'},
          {key:'partner_program',title:'Kit Partner e limiti del Piano Compensi',topicKey:'partner_program',audience:'partner',marketCode:'IT',languageCode:'it',version:'2026-11-17',approvalStatus:'approved',extractionStatus:'extracted',scope:'percorso Partner; nessuna promessa di rimborso o reddito'},
          {key:'compensation_plan',title:'Piano Compensi Zinzino EU 2025 — guida italiana',topicKey:'partner_compensation',audience:'partner',marketCode:'EU',languageCode:'it',version:'EU-2025-IT-reference-2026-11',approvalStatus:'approved',extractionStatus:'extracted',scope:'riferimento ufficiale confermato; calcoli automatici disabilitati'},
          {key:'compensation_rules',title:'Regole Piano Compensi EU 2025 — estrazione strutturata fase 2',topicKey:'partner_compensation',audience:'partner',marketCode:'EU',languageCode:'it',version:'EU-2025-phase-2-2026-11',approvalStatus:'approved',extractionStatus:'extracted',scope:'regole di riferimento non eseguibili'},
          {key:'balance_test',title:'BalanceTest — scheda prodotto e istruzioni ufficiali',topicKey:'product_sheet',productName:'BalanceTest',audience:'both',marketCode:'IT',languageCode:'it',version:'Product-Sheet-2026-10-06',approvalStatus:'approved',extractionStatus:'extracted',scope:'scheda prodotto italiana'},
          {key:'balance_oil_plus',title:'BalanceOil+ — Scheda prodotto ufficiale (IT)',topicKey:'product_sheet',productName:'BalanceOil+',audience:'both',marketCode:'IT',languageCode:'it',version:'2026-04-01',approvalStatus:'approved',extractionStatus:'extracted',scope:'scheda prodotto italiana'},
          {key:'balance_test_en',title:'BalanceTest – Scheda prodotto e istruzioni ufficiali (EN)',topicKey:'product_sheet',productName:'BalanceTest',audience:'both',marketCode:'EN-EU',languageCode:'en',version:'2026-08-24',approvalStatus:'approved',extractionStatus:'extracted',scope:'documento inglese; non usare come fonte testuale italiana'},
          {key:'cologne_list',title:'Cologne List® (Kölner Liste®)',topicKey:'certification',productName:'BalanceOil+',audience:'both',marketCode:'IT',languageCode:'en',approvalStatus:'approved',extractionStatus:'extracted',scope:'certificazione; documento inglese'},
          {key:'halal_certificate',title:'Certificato Halal Lýsi – elenco prodotti certificati',topicKey:'certification',productName:'BalanceOil+',audience:'both',marketCode:'IT',languageCode:'en',version:'2026-02-23',approvalStatus:'approved',extractionStatus:'extracted',scope:'certificazione; documento inglese'},
          {key:'fish_oil_standards',title:'Ultra-puro — standard olio di pesce',topicKey:'quality_standards',audience:'both',marketCode:'IT',languageCode:'en',approvalStatus:'approved',extractionStatus:'extracted',scope:'standard qualità; documento inglese'},
          {key:'ce_ivd_certificate',title:'CE-IVD-Bulleri-Group',topicKey:'certification',productName:'BalanceTest',audience:'both',marketCode:'IT',languageCode:'en',version:'2022-05-13',approvalStatus:'approved',extractionStatus:'extracted',scope:'certificazione; documento inglese da contestualizzare prima dell’uso'},
          {key:'privacy_policy',title:'Privacy e trattamento dei dati personali',topicKey:'legal_and_privacy',audience:'both',marketCode:'IT',languageCode:'it',version:'Versione 1.0 EU',approvalStatus:'approved',extractionStatus:'extracted',scope:'documento privacy'},
          {key:'terms',title:'Termini e condizioni generali',topicKey:'legal_and_privacy',audience:'both',marketCode:'IT',languageCode:'it',version:'2022-02',approvalStatus:'approved',extractionStatus:'extracted',scope:'termini e condizioni'},
          {key:'gmp_certificate',title:'Certificato GMP',topicKey:'quality_standards',audience:'both',marketCode:'IT',languageCode:'it',approvalStatus:'pending',extractionStatus:'unavailable',scope:'non utilizzabile finché non approvato ed estratto'}
        ]
      },
      guardrails:[
        'Non inventare prezzi, commissioni, qualifiche, risultati o caratteristiche di prodotto.',
        'Non formulare promesse di reddito o affermazioni mediche.',
        'Distinguere informazioni ufficiali, contenuti pubblici di terzi e ipotesi da verificare.',
        'Non presentare una persona come interessata a una collaborazione senza un segnale pubblico esplicito.',
        'Non confondere il sito generale Misura Test Benessere con il sito ufficiale o replica Zinzino.',
        'Non inserire automaticamente link commerciali in ogni primo messaggio: scegliere il sito in base all’interesse espresso dal contatto.'
      ]
    }
  };
  const active=companies.zinzino;
  window.NEXTWAY_COMPANY_CONFIG={version:1,activeCompanyId:active.id,companies,active};
})();
