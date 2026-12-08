import puppeteer from 'puppeteer';

const SERVER_REGIONS = [
  { key: 'europe', label: 'Europe', ptLabel: 'Europa' },
  { key: 'north-america', label: 'North America', ptLabel: 'América do Norte' },
  { key: 'brazil', label: 'South America', ptLabel: 'América do Sul' },
  { key: 'east-asia', label: 'Asia', ptLabel: 'Ásia' },
  { key: 'oceania', label: 'Oceania', ptLabel: 'Oceânia' }
];

const EVENT_TRANSLATIONS = {
  'Bird City': 'Cidade dos Pássaros',
  'Ceasefire': 'Cessar-fogo',
  'Close Scrutiny': 'Inspeção Rigorosa',
  'Harvester': 'Ceifadora',
  'Night Raid': 'Incursão Noturna',
  'Prospecting Probes': 'Sondas de Prospecção',
  'Redirection': 'Redirecionamento',
  'Cold Snap': 'Onda de Frio',
  'Lush Blooms': 'Floração Viçosa',
  'Matriarch': 'Matriarca',
  'Electromagnetic Storm': 'Tempestade Eletromagnética',
  'Launch Tower Loot': 'Saque da Torre de Lançamento',
  'ARC Frigate': 'Fragata ARC',
  'Snowblind': 'Cegueira da Neve',
  'Hurricane': 'Furacão',
  'Locked Gate': 'Portão Trancado',
  'Hidden Bunker': 'Bunker Escondido',
  'Husk Graveyard': 'Cemitério de Carcaças',
  'Beachcombing': 'Garimpo na Praia'
};

const MAP_TRANSLATIONS = {
  'Buried City': 'Cidade Soterrada',
  'The Blue Gate': 'Portão Azul',
  'Blue Gate': 'Portão Azul',
  'Spaceport': 'Espaçoporto',
  'Dam Battlegrounds': 'Campos de Batalhas da Represa',
  'Riven Tides': 'Marés Partidas',
  'Pendola Pass': 'Passagem Pendola',
  'Stella Montis': 'Stella Montis'
};

const ALL_MAPS = [
  'Campos de Batalhas da Represa',
  'Espaçoporto',
  'Marés Partidas',
  'Cidade Soterrada',
  'Portão Azul',
  'Passagem Pendola',
  'Stella Montis'
];

function translateEvent(name) {
  if (!name) return '';
  const clean = name.trim();
  return EVENT_TRANSLATIONS[clean] || clean;
}

function translateMap(name) {
  if (!name) return '';
  const clean = name.trim();
  return MAP_TRANSLATIONS[clean] || clean;
}

async function selectRegionOnPage(page, regionLabel) {
  const beforeSnapshot = await page.evaluate(() => document.body.innerText);

  const clicked = await page.evaluate((targetText) => {
    const candidates = Array.from(document.querySelectorAll('button, [role="option"], [role="button"], li, div, span'));
    const match = candidates.find((el) => {
      const text = (el.innerText || el.textContent || '').trim();
      return text === targetText && el.offsetParent !== null;
    });
    if (!match) return false;
    match.scrollIntoView({ block: 'center' });
    match.click();
    return true;
  }, regionLabel);

  if (!clicked) {
    // Caso o seletor de região seja um <select> nativo
    await page.select('select', regionLabel).catch(() => {});
  }

  await page.waitForFunction(
    (prevText) => document.body.innerText !== prevText,
    { timeout: 6000 },
    beforeSnapshot
  ).catch(() => {});

  await new Promise((r) => setTimeout(r, 800));
}

async function extractRegionConditions(page, regionObj) {
  const now = Date.now();

  const rawData = await page.evaluate(() => {
    const bodyText = document.body.innerText || '';
    const lines = bodyText.split('\n').map((l) => l.trim()).filter(Boolean);

    const activeIdx = lines.findIndex((l) => /^Active now$/i.test(l));
    const upcomingIdx = lines.findIndex((l) => /^Coming up/i.test(l));

    const activeSection = activeIdx >= 0
      ? lines.slice(activeIdx + 1, upcomingIdx > activeIdx ? upcomingIdx : undefined)
      : [];

    return {
      lines,
      activeSection
    };
  });

  // Agrupa os itens de "Active now" (ex.: timer, condição + mapa, janela de horário)
  const activeEvents = [];
  for (let i = 0; i < rawData.activeSection.length; i++) {
    const line = rawData.activeSection[i];
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(line)) {
      const detailLine = rawData.activeSection[i + 1] || '';
      const timeWindow = rawData.activeSection[i + 2] || '';

      // Tenta casar "<Condição> <Mapa>" pelos mapas conhecidos
      let matchedMap = '';
      let matchedCondition = detailLine;

      for (const engMap of Object.keys(MAP_TRANSLATIONS)) {
        if (detailLine.endsWith(` ${engMap}`) || detailLine === engMap) {
          matchedMap = engMap;
          matchedCondition = detailLine.slice(0, detailLine.length - engMap.length).trim();
          break;
        }
      }

      if (matchedCondition || matchedMap) {
        activeEvents.push({
          map: translateMap(matchedMap),
          conditionName: translateEvent(matchedCondition),
          remainingText: line,
          timeWindow,
          end: now + 60 * 60 * 1000
        });
      }
    }
  }

  const mapStatus = ALL_MAPS.map((mapLabel) => {
    const found = activeEvents.find((ev) => ev.map === mapLabel);
    return {
      label: mapLabel,
      event: found
        ? {
            conditionName: found.conditionName,
            remainingText: found.remainingText,
            timeWindow: found.timeWindow,
            end: found.end
          }
        : null
    };
  });

  return {
    region: regionObj.key,
    regionLabel: regionObj.ptLabel,
    fetchedAt: now,
    mapStatus,
    upcoming: []
  };
}

export async function getAllConditions() {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu'
      ]
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1366, height: 900 });
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
    );

    await page.goto('https://arcraiders.com/map-conditions', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    await page.waitForFunction(
      () => document.body.innerText.includes('Active now') || document.body.innerText.includes('Server Region'),
      { timeout: 15000 }
    );

    const results = [];
    for (const regionObj of SERVER_REGIONS) {
      await selectRegionOnPage(page, regionObj.label);
      const regionData = await extractRegionConditions(page, regionObj);
      results.push(regionData);
    }

    return results;
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

export async function getConditions(region = 'brazil') {
  const all = await getAllConditions();
  return all.find((r) => r.region === region) || all[0];
}