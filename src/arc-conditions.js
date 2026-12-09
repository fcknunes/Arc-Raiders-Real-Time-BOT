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
  'Ceasefire': 'Cessar Fogo',
  'Close Scrutiny': 'Inspeção Rigorosa',
  'Harvester': 'Ceifadora',
  'Night Raid': 'Incursão Noturna',
  'Prospecting Probes': 'Sondas de Prospecção',
  'Redirection': 'Redirecionamento',
  'Cold Snap': 'Onda de Frio',
  'Lush Blooms': 'Floração Fartas',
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

const REGION_LABELS_LIST = SERVER_REGIONS.map((r) => r.label.toLowerCase());

function normalizeKey(str) {
  return (str || '').trim().toLowerCase();
}

export function displayConditionName(name) {
  if (!name) return '';
  const clean = name.trim();
  const found = Object.entries(EVENT_TRANSLATIONS).find(
    ([eng]) => normalizeKey(eng) === normalizeKey(clean)
  );
  return found ? found[1] : clean;
}

export function displayMapName(name) {
  if (!name) return '';
  const clean = name.trim();
  const found = Object.entries(MAP_TRANSLATIONS).find(
    ([eng]) => normalizeKey(eng) === normalizeKey(clean)
  );
  return found ? found[1] : clean;
}

function isKnownMap(text) {
  const norm = normalizeKey(text);
  return Object.keys(MAP_TRANSLATIONS).some((eng) => normalizeKey(eng) === norm);
}

async function selectRegionOnPage(page, regionLabel) {
  // 1. Verifica se a região já está selecionada no texto próximo a "Server Region:"
  const alreadySelected = await page.evaluate((target) => {
    const body = document.body.innerText || '';
    const regex = new RegExp(`Server Region:\\s*${target}`, 'i');
    return regex.test(body);
  }, regionLabel);

  if (alreadySelected) return;

  const beforeSnapshot = await page.evaluate(() => document.body.innerText);

  // 2. Abre o dropdown clicando no botão/caixa que exibe a região atual ao lado de "Server Region:"
  await page.evaluate((knownRegions) => {
    const elements = Array.from(document.querySelectorAll('button, [role="combobox"], [role="button"], select, div, span'));
    // Procura o elemento visível que contém exatamente o nome da região atualmente selecionada
    const trigger = elements.find((el) => {
      if (el.offsetParent === null) return false;
      const text = (el.innerText || el.textContent || '').trim().toLowerCase();
      if (!knownRegions.includes(text)) return false;
      const parentText = (el.parentElement?.innerText || '').toLowerCase();
      return parentText.includes('server region');
    });
    if (trigger) {
      trigger.scrollIntoView({ block: 'center' });
      trigger.click();
    }
  }, REGION_LABELS_LIST);

  await new Promise((r) => setTimeout(r, 350));

  // 3. Clica na opção desejada dentro do menu aberto (ou <select> nativo)
  const clicked = await page.evaluate((targetText) => {
    const targetNorm = targetText.trim().toLowerCase();
    const candidates = Array.from(
      document.querySelectorAll('[role="option"], [role="menuitem"], li, button, div, span')
    );
    // Pega o último elemento visível correspondente (normalmente o item do menu suspenso aberto)
    const matches = candidates.filter((el) => {
      if (el.offsetParent === null) return false;
      const text = (el.innerText || el.textContent || '').trim().toLowerCase();
      return text === targetNorm && el.children.length === 0;
    });
    const chosen = matches[matches.length - 1];
    if (!chosen) return false;
    chosen.scrollIntoView({ block: 'center' });
    chosen.click();
    return true;
  }, regionLabel);

  if (!clicked) {
    await page.select('select', regionLabel).catch(() => {});
  }

  await page
    .waitForFunction(
      (prevText) => document.body.innerText !== prevText,
      { timeout: 5000 },
      beforeSnapshot
    )
    .catch(() => {});

  await new Promise((r) => setTimeout(r, 700));
}

function parseEventLines(sectionLines, now) {
  const parsed = [];

  for (let i = 0; i < sectionLines.length; i++) {
    const line = sectionLines[i];
    if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(line)) continue;

    const next1 = sectionLines[i + 1] || '';
    const next2 = sectionLines[i + 2] || '';
    const next3 = sectionLines[i + 3] || '';

    let rawCondition = '';
    let rawMap = '';
    let timeWindow = '';

    // Formato padrão do site:
    // line   = "5:46"
    // next1  = "Bird City"
    // next2  = "BURIED CITY"
    // next3  = "Dec 8 · 8:00 PM - 9:00 PM"
    if (next1 && next2 && isKnownMap(next2)) {
      rawCondition = next1;
      rawMap = next2;
      timeWindow = next3;
    } else if (next1) {
      // Fallback caso venham na mesma linha (ex: "Bird City Buried City")
      for (const engMap of Object.keys(MAP_TRANSLATIONS)) {
        const normLine = normalizeKey(next1);
        const normMap = normalizeKey(engMap);
        if (normLine.endsWith(` ${normMap}`) || normLine === normMap) {
          rawMap = engMap;
          rawCondition = next1.slice(0, next1.length - engMap.length).trim();
          timeWindow = next2;
          break;
        }
      }
    }

    if (rawCondition && rawMap) {
      parsed.push({
        map: displayMapName(rawMap),
        mapDisplayName: displayMapName(rawMap),
        conditionName: displayConditionName(rawCondition),
        remainingText: line,
        timeWindow,
        end: now + 60 * 60 * 1000
      });
    }
  }

  return parsed;
}

async function extractRegionConditions(page, regionObj) {
  const now = Date.now();

  const rawData = await page.evaluate(() => {
    const bodyText = document.body.innerText || '';
    const lines = bodyText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const activeIdx = lines.findIndex((l) => /^Active now$/i.test(l));
    const upcomingIdx = lines.findIndex((l) => /^Coming up/i.test(l));

    const activeSection =
      activeIdx >= 0
        ? lines.slice(activeIdx + 1, upcomingIdx > activeIdx ? upcomingIdx : undefined)
        : [];

    const upcomingSection = upcomingIdx >= 0 ? lines.slice(upcomingIdx + 1) : [];

    return { activeSection, upcomingSection };
  });

  const activeEvents = parseEventLines(rawData.activeSection, now);
  const upcomingEvents = parseEventLines(rawData.upcomingSection, now);

  const mapStatus = ALL_MAPS.map((mapLabel) => {
    const found = activeEvents.find((ev) => ev.map === mapLabel);
    return {
      map: mapLabel,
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
    upcoming: upcomingEvents
  };
}

export async function getAllConditions() {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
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
      () => /active now/i.test(document.body.innerText) || /server region/i.test(document.body.innerText),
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