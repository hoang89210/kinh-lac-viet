/**
 * Application controller for Kinh Lạc Việt Visualize.
 * Minimal-prose, tactile-first controller wiring 3D needling, moxa warming,
 * 60s acupressure breath rings, and the 24-hour Ziwu Liuzhu Shichen dial.
 */
import {
  channels,
  acupoints,
  modeledAcupoints,
  acupointsByCode,
  modeledByCode,
  channelColors,
  channelMeta,
  cunReference,
  associations,
  classicCombos,
  symptomKeywords,
  SHICHEN_CYCLE,
  getCurrentShichenMeridian,
  getShichenByIndex,
  getLocatingMethod,
  searchAcupoints,
} from './data/index.js';
import {
  uiTermsVi as ui,
  regionOptions,
  channelShort,
  channelTitle,
  channelElement,
  channelShichen,
  regionLabel,
  elementLabel,
  branchLabel,
  organLabel,
  needleStatus,
  moxaStatus,
  breathLabel,
} from './data/i18n.vi.js';
import { viPointName, viText, viProse, viLabel } from './data/vi-terms.js';
import { studyNotesVi } from './data/notes-vi.js';
import { pointLinksVi } from './data/point-links-vi.js';
import { buildConfuseDeck, buildDailyLesson, dateKey } from './data/daily-lesson.js';
import { getPointClassCodes, pointClassFilters, pointClassLabel } from './data/point-classes-vi.js';
import { mountAcupointAtlas, MATERIAL_MODES } from './scene/atlas-scene.js';
import { resolveGuideSpec } from './scene/locating-guide.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const FAV_STORAGE_KEY = 'kinhlac_favs_v1';
const RING_CIRCUMFERENCE = 2 * Math.PI * 26; // r=26 -> 163.36

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAV_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.filter((c) => Boolean(acupointsByCode[c])));
  } catch {
    // Ignore storage errors in private browsing modes
  }
  return new Set();
}

function saveFavorites(set) {
  try {
    localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage errors
  }
}

const urlParams = new URLSearchParams(location.search);
const requestedCode = (urlParams.get('point') || location.hash.replace(/^#/, '')).toUpperCase();
const initialMaterial = MATERIAL_MODES.includes(urlParams.get('mat')) ? urlParams.get('mat') : 'jade';
const initialPoint = (requestedCode && modeledByCode[requestedCode]) || acupointsByCode.LI4 || modeledAcupoints[0];

let selectedPt = initialPoint;
let currentMaterial = initialMaterial;
let region = '全部';
let query = '';
let channelFilter = '全部';
let scope = 'model';
let classFilter = 'all';
let effectPaused = false;
let autoRotate = false;
let activeComboId = null;
let wideStage = false;
const favoritesSet = loadFavorites();

// Shichen scrubber state
const wallClockShichen = getCurrentShichenMeridian();
let currentShichenIdx = wallClockShichen.branchIdx;
let shichenPlayTimer = null;

// Quiz state
let quizActive = false;
let confuseState = null;
let lessonStep = -1;
const DAILY_KEY = 'kinhlac_daily_v1';
let quizDeck = [];
let quizCurrentPt = null;
let quizScore = 0;
let quizStreak = 0;

function syncUrlParams() {
  if (!history?.replaceState || !selectedPt) return;
  const params = new URLSearchParams(location.search);
  params.set('point', selectedPt.code);
  params.set('mat', currentMaterial);
  history.replaceState(null, '', `${location.pathname}?${params.toString()}`);
}

function syncShichenUI(info) {
  currentShichenIdx = info.branchIdx;
  if ($('#shichenText')) {
    const isLive = info.branchIdx === getCurrentShichenMeridian().branchIdx;
    $('#shichenText').textContent = `${branchLabel(info.branchIdx)} ${isLive ? 'đang giờ' : 'diễn'} · ${channelShort(info.meridian)}`;
  }
  if ($('#shichenDialTitle')) $('#shichenDialTitle').textContent = `${branchLabel(info.branchIdx)} ${info.hours}`;
  if ($('#shichenDialMeridian')) {
    $('#shichenDialMeridian').textContent = `${channelTitle(info.meridian)} · ${elementLabel(info.element)}`;
  }
  if ($('#shichenSlider')) $('#shichenSlider').value = String(info.branchIdx);
  $$('#shichenBranches button').forEach((btn) => {
    const active = Number(btn.dataset.branch) === info.branchIdx;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
}

function syncFavUI() {
  if ($('#favCount')) $('#favCount').textContent = String(favoritesSet.size);
  const btn = $('#favPointBtn');
  if (btn && selectedPt) {
    const isFav = favoritesSet.has(selectedPt.code);
    btn.textContent = isFav ? '★' : '☆';
    btn.classList.toggle('active', isFav);
    btn.setAttribute('aria-pressed', String(isFav));
    btn.title = isFav ? ui.favorited : ui.favorite;
  }
}

function getSiblings() {
  return acupoints
    .filter((p) => p.meridian === selectedPt.meridian && (scope === 'catalog' || p.modeled))
    .sort((a, b) => a.order - b.order);
}

function syncMeridianPills() {
  $$('#meridianPills button').forEach((b) => {
    b.classList.toggle('active', b.dataset.channel === channelFilter);
  });
  if ($('#immMeridian') && $('#immMeridian').value !== channelFilter) {
    $('#immMeridian').value = channelFilter;
  }
  if ($('#channelBadgeMini')) {
    $('#channelBadgeMini').textContent =
      channelFilter === '全部' ? ui.all : channelShort(channelFilter);
  }
  const filterBadge = $('#activeFilterBadge');
  if (filterBadge) {
    const parts = [];
    if (scope === 'favorites') parts.push(`★ ${favoritesSet.size}`);
    if (channelFilter !== '全部') parts.push(channelShort(channelFilter));
    if (region !== '全部' && scope !== 'catalog') parts.push(regionLabel(region));
    if (classFilter !== 'all') parts.push(pointClassLabel(classFilter));
    if (query) parts.push(`“${query}”`);
    if (activeComboId) {
      const combo = classicCombos.find((c) => c.id === activeComboId);
      if (combo) parts.push(combo.name);
    }
    filterBadge.hidden = parts.length === 0;
    filterBadge.textContent = parts.join(' · ');
  }
}

function renderPointList() {
  const classCodes = getPointClassCodes(classFilter);
  const filtered = searchAcupoints(query, {
    meridian: channelFilter,
    region,
    modeledOnly: classCodes ? false : scope === 'model',
    favoritesSet: scope === 'favorites' ? favoritesSet : null,
  }).filter((point) => !classCodes || classCodes.has(point.code));
  atlas?.setFilter({ classCodes });

  if (!query) {
    filtered.sort((a, b) => (a.meridian === b.meridian ? a.order - b.order : 0));
  }

  const modeledCount = filtered.filter((p) => p.modeled).length;
  if ($('#count')) $('#count').textContent = `${filtered.length} huyệt`;
  if ($('#stageCount')) $('#stageCount').textContent = `${modeledCount} 3D`;

  const normQ = query.trim().toLowerCase();
  const emptyMsg =
    scope === 'favorites' && favoritesSet.size === 0
      ? ui.emptyFav
      : ui.emptySearch;

  $('#list').innerHTML = filtered.length
    ? filtered
        .map((p) => {
          const matchedSym = normQ && symptomKeywords[p.code]?.includes(normQ);
          const shortMer = channelShort(p.meridian) || p.channel;
          const subTag =
            channelFilter === '全部'
              ? `${shortMer} · ${p.modeled ? regionLabel(p.region) : ui.catalog}`
              : p.modeled
                ? regionLabel(p.region)
                : ui.catalogOnly;
          return `<button class="point-row ${p.id === selectedPt.id ? 'active' : ''}" data-id="${p.id}">
            <span class="row-main">
              <b>
                <i class="row-dot" style="background:${channelColors[p.meridian]};color:${channelColors[p.meridian]}"></i>
                ${viPointName(p.code, p.name)}
                ${favoritesSet.has(p.code) ? '<i class="fav-mini">★</i>' : ''}
                ${p.important ? `<i class="key-badge">${ui.important}</i>` : ''}
                ${matchedSym ? `<i class="fx-badge">${query}</i>` : ''}
              </b>
            </span>
            <span class="row-meta">
              <small>${subTag}</small>
              <code>${p.code}</code>
            </span>
          </button>`;
        })
        .join('')
    : `<p class="muted empty-hint">${emptyMsg}</p>`;

  $('#list')
    .querySelectorAll('button')
    .forEach((b) => (b.onclick = () => atlas?.selectPoint(+b.dataset.id, { focus: true })));

  const c = channels.find((ch) => ch.name === channelFilter);
  const meta = channelMeta[channelFilter];
  const metaEl = $('#channelMeta');
  if (metaEl) {
    if (c && meta) {
      const mCount = modeledAcupoints.filter((p) => p.meridian === c.name).length;
      metaEl.hidden = false;
      metaEl.innerHTML =
        `<span class="meta-tag gold">${channelElement(c.name)}</span>` +
        `<span class="meta-tag">${channelShichen(c.name)}</span>` +
        `<span class="meta-tag">${c.names.length} huyệt (${mCount} 3D)</span>`;
    } else {
      metaEl.hidden = true;
    }
  }
  syncMeridianPills();
}

function renderLinkChips(container, codes, kind) {
  if (!container) return;
  const list = (codes || []).filter((code) => acupointsByCode[code]);
  container.innerHTML = list.length
    ? list
        .map((code) => {
          const name = viPointName(code, acupointsByCode[code].name);
          return `<button type="button" class="link-chip ${kind}" data-code="${code}">${name} <small>${code}</small></button>`;
        })
        .join('')
    : '<span class="source-note">Chưa gắn</span>';
  container.querySelectorAll('button').forEach((btn) => {
    btn.onclick = (event) => {
      event.stopPropagation();
      atlas?.selectPoint(btn.dataset.code, { focus: true });
    };
  });
}

function renderPinStudyLinks(links) {
  const box = $('#pinStudyLinks');
  if (!box) return;
  const confuse = links.confuse || [];
  const pair = links.pair || [];
  if (!confuse.length && !pair.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  box.innerHTML =
    `<div class="link-row">${confuse
      .filter((code) => acupointsByCode[code])
      .map((code) => `<button type="button" class="link-chip confuse" data-code="${code}">${viPointName(code, acupointsByCode[code].name)}</button>`)
      .join('')}</div>` +
    `<div class="link-row">${pair
      .filter((code) => acupointsByCode[code])
      .map((code) => `<button type="button" class="link-chip pair" data-code="${code}">${viPointName(code, acupointsByCode[code].name)}</button>`)
      .join('')}</div>`;
  box.querySelectorAll('button').forEach((btn) => {
    btn.onclick = (event) => {
      event.stopPropagation();
      atlas?.selectPoint(btn.dataset.code, { focus: true });
    };
  });
}

function renderDossier(p, guideSpec = null) {
  selectedPt = p;
  for (const key of ['code', 'pinyin']) {
    if ($('#' + key)) $('#' + key).textContent = p[key];
  }
  if ($('#name')) $('#name').textContent = viPointName(p.code, p.name);
  if ($('#location')) $('#location').textContent = viProse(p.location);
  const mColor = channelColors[p.meridian] || '#6ef2de';
  if ($('#meridian')) {
    $('#meridian').style.borderColor = mColor + '66';
    $('#meridian').style.color = mColor;
    $('#meridian').textContent = channelShort(p.meridian);
    $('#meridian').title = channelTitle(p.meridian);
  }

  const meta = channelMeta[p.meridian] || { element: '奇穴', shichen: '经验效穴', branchIdx: -1 };
  if ($('#elementBadge')) $('#elementBadge').textContent = channelElement(p.meridian) || elementLabel(meta.element);
  if ($('#regionChip')) $('#regionChip').textContent = `📍 ${regionLabel(p.region)}`;
  if ($('#bilateralBadge')) $('#bilateralBadge').textContent = p.bilateral ? `⚖ ${ui.bilateral}` : `⚖ ${ui.midline}`;

  const spEl = $('#specialBadge');
  if (spEl) {
    spEl.hidden = !p.specialTag;
    if (p.specialTag) spEl.textContent = viText(p.specialTag);
  }

  if ($('#modelStatus')) {
    $('#modelStatus').textContent = p.important ? `★ ${ui.important}` : p.modeled ? '● 3D' : `○ ${ui.catalog}`;
    $('#modelStatus').classList.toggle('important', p.important);
  }

  if ($('#focus')) {
    $('#focus').disabled = !p.modeled;
    $('#focus').textContent = p.modeled ? ui.focus : ui.no3d;
  }

  const loc = getLocatingMethod(p.code);
  const resolvedGuide = guideSpec || (p.modeled ? resolveGuideSpec(p, modeledByCode) : null);

  if ($('#locPosture')) {
    $('#locPosture').hidden = !(loc && loc.posture);
    if (loc?.posture) $('#locPosture').textContent = `🧘 ${viText(loc.posture.split(' · ')[0])}`;
  }
  if ($('#dossierFormulaBar')) {
    $('#dossierFormulaBar').textContent = resolvedGuide
      ? `📐 ${viLabel(resolvedGuide.formula, `Thước · ${viPointName(p.code, p.name)}`)}`
      : `📐 ${channelTitle(p.meridian)} · ước theo huyệt 3D lân cận`;
  }
  const study = studyNotesVi[p.code];
  const links = pointLinksVi[p.code] || { confuse: [], pair: [] };
  const studyCard = $('#studyCard');
  if (studyCard) {
    studyCard.hidden = !study;
    if (study) {
      if ($('#studyLocate')) $('#studyLocate').textContent = study.locate;
      if ($('#studyFunction')) $('#studyFunction').textContent = study.fn.replace(/^Học tập:\s*/, '');
      if ($('#studyIndication')) $('#studyIndication').textContent = study.indication.replace(/^Ghi nhớ:\s*/, '');
      if ($('#studyCaution')) {
        $('#studyCaution').textContent = study.caution
          ? `${study.caution} Chỉ để học, không phải bài châm.`
          : 'Chỉ để học vị trí và ghi nhớ giáo trình, không phải bài châm.';
      }
      renderLinkChips($('#studyConfuse'), links.confuse, 'confuse');
      renderLinkChips($('#studyPair'), links.pair, 'pair');
    }
  }
  renderPinStudyLinks(links);
  if (!activeComboId) atlas?.setStudyLinks(links.confuse, links.pair);
  if ($('#locStandard')) $('#locStandard').textContent = study?.locate || (loc ? viProse(loc.locate) : '');
  if ($('#locRenji')) {
    $('#locRenji').textContent = study
      ? `${study.fn} ${study.indication}`
      : loc
        ? viProse(loc.renji)
        : '';
  }

  const hasCaution = Boolean(study?.caution || (loc && loc.modeled && loc.caution));
  if ($('#locCaution')) $('#locCaution').hidden = !hasCaution;
  if (hasCaution && $('#locCautionText')) {
    $('#locCautionText').textContent = study?.caution || viProse(loc?.caution);
  }
  if ($('#locCautionChip')) {
    $('#locCautionChip').hidden = !hasCaution;
    if (hasCaution) {
      $('#locCautionChip').textContent = '⚠ Lưu ý học tập';
      $('#locCautionChip').title = study?.caution || viProse(loc?.caution);
    }
  }
  if ($('#replayGuide')) $('#replayGuide').disabled = !p.modeled;

  // Clickable Symptom Chips
  const rawSyms = symptomKeywords[p.code] ? symptomKeywords[p.code].split(/\s+/).filter(Boolean) : [];
  const targetSyms = p.association ? p.association.targets.map((t) => t[0]) : [];
  const chipsList = [...new Set([...rawSyms.slice(0, 8), ...targetSyms])].slice(0, 9);
  if ($('#symptomSection')) $('#symptomSection').hidden = chipsList.length === 0;
  if ($('#dossierSymptomChips')) {
    $('#dossierSymptomChips').innerHTML = chipsList
      .map((tag) => `<button type="button" class="sym-chip ${query === tag ? 'active' : ''}" data-sym="${tag}">${viText(tag)}</button>`)
      .join('');
    $('#dossierSymptomChips').querySelectorAll('.sym-chip').forEach((btn) => {
      btn.onclick = () => {
        const nextSym = query === btn.dataset.sym ? '' : btn.dataset.sym;
        query = nextSym;
        if ($('#search')) $('#search').value = nextSym;
        if (nextSym && channelFilter !== '全部') {
          channelFilter = '全部';
        }
        atlas?.setFilter({ query, channel: channelFilter });
        renderDossier(selectedPt);
      };
    });
  }

  const c = channels.find((ch) => ch.name === p.meridian);
  if ($('#shichenDetail')) {
    const mTotal = c ? `${c.names.length} huyệt · ${modeledAcupoints.filter((x) => x.meridian === c.name).length} 3D` : '2 kỳ huyệt';
    const routeTag = '';
    $('#shichenDetail').innerHTML =
      `<span class="v-chip gold">🕒 ${channelShichen(p.meridian) || meta.shichen}</span>` +
      `<span class="v-chip cyan">☯ ${channelElement(p.meridian) || elementLabel(meta.element)}</span>` +
      routeTag +
      `<span class="v-chip">${mTotal}</span>`;
  }

  const sib = getSiblings();
  const i = sib.findIndex((x) => x.id === p.id);
  if ($('#neighborIndex')) $('#neighborIndex').textContent = `${i + 1} / ${sib.length}`;
  if ($('#meridianProgress i')) {
    const pct = sib.length > 0 ? Math.max(8, ((i + 1) / sib.length) * 100) : 100;
    $('#meridianProgress i').style.width = `${pct.toFixed(1)}%`;
  }
  if ($('#previous')) $('#previous').disabled = i <= 0;
  if ($('#next')) $('#next').disabled = i < 0 || i === sib.length - 1;
  if ($('#nearby')) {
    $('#nearby').innerHTML = sib
      .slice(Math.max(0, i - 3), i + 4)
      .map((x) => `<button data-id="${x.id}" class="${x.id === p.id ? 'active' : ''}">${viPointName(x.code, x.name)}<small>${x.code}</small></button>`)
      .join('');
    $('#nearby')
      .querySelectorAll('button')
      .forEach((b) => (b.onclick = () => atlas?.selectPoint(+b.dataset.id, { focus: true })));
  }

  $$('#effectExamples button').forEach((b) => b.classList.toggle('active', b.dataset.code === p.code));

  const info = associations[p.code];
  if ($('#effectKind')) $('#effectKind').textContent = info ? viText(info.kind) : 'Chưa gắn';
  if ($('#effectTargetChips')) {
    $('#effectTargetChips').innerHTML = info
      ? info.targets.map((t) => `<span class="v-chip cyan">✦ ${viText(t[0])}</span>`).join('')
      : `<span class="v-chip">Chưa có đường nối 3D</span>`;
  }
  if ($('#effectSummary')) {
    $('#effectSummary').textContent = info
      ? viProse(info.note)
      : 'Huyệt này chưa có mô tả liên kết vùng.';
  }
  if ($('#effectSource')) {
    $('#effectSource').hidden = !info;
    if (info) $('#effectSource').href = info.source;
  }
  if ($('#pauseEffects')) $('#pauseEffects').disabled = !info;
  if ($('#fitEffects')) $('#fitEffects').disabled = !info;

  // Disable tactile 3D tools only when catalog-only point has no 3D position
  $$('[data-therapy]').forEach((b) => {
    b.disabled = !p.modeled;
  });

  syncFavUI();
  if (window.matchMedia('(max-width: 900px)').matches) document.body.classList.add('sheet-open');
  renderPointList();
  const activeRow = $('#list .point-row.active');
  if (activeRow) activeRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  syncUrlParams();
}

// ==================== TACTILE THERAPY UI SYNC ====================
function describeNeedleDepth(pct) {
  return needleStatus(pct);
}

function describeMoxaHeat(pct) {
  return moxaStatus(pct);
}

function syncTherapyUI(st) {
  if (!st) return;
  const mode = st.mode;
  $$('[data-therapy]').forEach((b) => {
    const active = b.dataset.therapy === mode;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });

  if ($('#therapyOffBtn')) $('#therapyOffBtn').hidden = mode === 'none';
  if ($('#therapyNeedlePane')) $('#therapyNeedlePane').hidden = mode !== 'needle';
  if ($('#therapyMoxaPane')) $('#therapyMoxaPane').hidden = mode !== 'moxa';
  if ($('#therapyPressPane')) $('#therapyPressPane').hidden = mode !== 'press';

  const pct = Math.round((st.intensity || 0) * 100);
  if (mode === 'needle') {
    if ($('#needleDepthSlider')) $('#needleDepthSlider').value = String(pct);
    if ($('#needleStatusBadge')) {
      $('#needleStatusBadge').textContent = describeNeedleDepth(pct);
      $('#needleStatusBadge').classList.toggle('deqi', st.deqiActive);
    }
  } else if (mode === 'moxa') {
    if ($('#moxaHeatSlider')) $('#moxaHeatSlider').value = String(pct);
    if ($('#moxaStatusBadge')) $('#moxaStatusBadge').textContent = describeMoxaHeat(pct);
    if ($('#moxaPeckBtn')) {
      $('#moxaPeckBtn').classList.toggle('active', Boolean(st.moxaPecking));
      $('#moxaPeckBtn').setAttribute('aria-pressed', String(Boolean(st.moxaPecking)));
    }
  } else if (mode === 'press') {
    if ($('#pressPauseBtn')) {
      $('#pressPauseBtn').textContent = st.pressPaused ? ui.resume : ui.pause;
    }
    if (st.breath) syncBreathTickUI(st.breath);
  }

  // Floating mini HUD on stage when sidebars are hidden (wide-stage / immersive)
  const hud = $('#stageTherapyHud');
  if (hud) {
    hud.hidden = mode === 'none';
    if (mode !== 'none') {
      const titles = { needle: ui.needleHud, moxa: ui.moxaHud, press: ui.pressHud };
      if ($('#stageTherapyTitle')) $('#stageTherapyTitle').textContent = titles[mode] || '';
      if ($('#stageTherapySlider')) {
        $('#stageTherapySlider').hidden = mode === 'press';
        $('#stageTherapySlider').value = String(pct);
      }
      if ($('#stageDeqiBtn')) $('#stageDeqiBtn').hidden = mode !== 'needle';
      if ($('#stageTherapyBadge') && mode !== 'press') {
        $('#stageTherapyBadge').textContent = st.deqiActive ? `✦ ${pct}% sóng` : `${pct}%`;
      }
    }
  }
}

function syncBreathTickUI(breath) {
  if (!breath) return;
  if ($('#pressPhaseTime')) $('#pressPhaseTime').textContent = breath.completed ? '✓' : `${breath.phaseRemain}s`;
  if ($('#pressPhaseLabel')) {
    $('#pressPhaseLabel').textContent = breathLabel(breath.phase) || breath.label;
    $('#pressPhaseLabel').dataset.phase = breath.phase;
  }
  if ($('#pressCycleMeta')) {
    $('#pressCycleMeta').textContent = `4s hít · 4s ấn · 4s thở · ${breath.cycleIndex}/${breath.totalCycles} · còn ${breath.totalRemain}s`;
  }
  if ($('#pressRingCircle')) {
    const offset = RING_CIRCUMFERENCE * (1 - breath.overallProgress);
    $('#pressRingCircle').style.strokeDashoffset = offset.toFixed(2);
  }
  if ($('#stageTherapyBadge') && atlas?.getTherapyState().mode === 'press') {
    $('#stageTherapyBadge').textContent = `${(breathLabel(breath.phase) || breath.label).split(' · ')[0]} ${breath.phaseRemain}s (${breath.totalRemain}s)`;
  }
}

// ==================== INITIALIZE STATIC CONTROLS ====================
if ($('#classFilters')) {
  $('#classFilters').innerHTML = pointClassFilters
    .map((item) => `<button type="button" data-class="${item.id}" class="${item.id === 'all' ? 'active' : ''}">${item.label}</button>`)
    .join('');
  $('#classFilters').querySelectorAll('button').forEach((btn) => {
    btn.onclick = () => {
      classFilter = btn.dataset.class;
      $('#classFilters').querySelectorAll('button').forEach((item) => item.classList.toggle('active', item === btn));
      renderPointList();
    };
  });
}

$('#regions').innerHTML = regionOptions
  .map((r) => `<button type="button" data-region="${r.id}" class="${r.id === '全部' ? 'active' : ''}">${r.label}</button>`)
  .join('');

$('#meridianPills').innerHTML =
  `<button data-channel="全部" class="active" title="${ui.allMeridians}">${ui.all}</button>` +
  channels
    .map(
      (c) =>
        `<button data-channel="${c.name}" title="${channelTitle(c.name)}"><i style="background:${c.color}"></i>${channelShort(c.name)}</button>`
    )
    .join('') +
  `<button data-channel="经外奇穴" title="${channelTitle('经外奇穴')}"><i style="background:${channelColors['经外奇穴']}"></i>${channelShort('经外奇穴')}</button>`;

if ($('#immMeridian')) {
  $('#immMeridian').innerHTML =
    `<option value="全部">${ui.allMeridians}</option>` +
    channels.map((c) => `<option value="${c.name}">${channelTitle(c.name)}</option>`).join('') +
    `<option value="经外奇穴">${channelTitle('经外奇穴')}</option>`;
}

if ($('#shichenBranches')) {
  $('#shichenBranches').innerHTML = SHICHEN_CYCLE.map(
    (item) =>
      `<button type="button" role="radio" data-branch="${item.branchIdx}" aria-checked="${item.branchIdx === currentShichenIdx}" title="${branchLabel(item.branchIdx)} (${item.hours}) · ${channelTitle(item.meridian)}">
        <b>${branchLabel(item.branchIdx)}</b>
        <small>${organLabel(item.organ)}</small>
      </button>`
  ).join('');
}

$('#effectExamples').innerHTML = ['LI4', 'PC6', 'ST36', 'GB20', 'CV12', 'BL40', 'LU7', 'LR3']
  .map((code) => `<button type="button" data-code="${code}">${viPointName(code, acupointsByCode[code].name)}</button>`)
  .join('');

if ($('#comboPills')) {
  $('#comboPills').innerHTML = classicCombos
    .map(
      (combo) =>
        `<button class="combo-pill" data-combo="${combo.id}" type="button">
          <b>${viText(combo.name)}</b>
          <small>${viText(combo.subtitle)}</small>
        </button>`
    )
    .join('');
}

if ($('#cunGrid')) {
  $('#cunGrid').innerHTML = cunReference
    .map(
      (item) => `<div class="cun-item">
        <div class="cun-item-head"><span>${viProse(item.label)}</span><b>${viText(item.value)}</b></div>
        <small>${viProse(item.note)}</small>
      </div>`
    )
    .join('');
}

if ($('#footerCount')) {
  $('#footerCount').textContent = `361 huyệt chính + 2 kỳ huyệt · ${modeledAcupoints.length} điểm 3D`;
}
syncShichenUI(wallClockShichen);
syncFavUI();

// ==================== MOUNT 3D ENGINE ====================
let atlas = null;
atlas = mountAcupointAtlas($('#canvas'), {
  point: initialPoint.code,
  material: initialMaterial,
  focusOnInit: Boolean(requestedCode && modeledByCode[requestedCode]),
  shichenBranchIdx: wallClockShichen.branchIdx,
  filter: { favoritesSet },
  overlays: {
    leaderSvgEl: $('#leaderLines'),
    labelsEl: $('#labels'),
    effectLabelsEl: $('#effectLabels'),
    guideLabelsEl: $('#guideLabels'),
    pinLocCardEl: $('#pinLocCard'),
    pinLocPointEl: $('#pinLocPoint'),
    pinLocPostureEl: $('#pinLocPosture'),
    pinLocFormulaEl: $('#pinLocFormula'),
    hoverTipEl: $('#hoverTip'),
  },
  onSelect(pt, meta) {
    if (confuseState?.active && !confuseState.answered) {
      const question = confuseState.questions[confuseState.index];
      if (question && pt.code !== question.target && pt.code !== question.distractor) {
        if ($('#confuseResult')) {
          $('#confuseResult').hidden = false;
          $('#confuseResult').textContent = 'Chạm một trong hai vòng đang sáng.';
        }
        return;
      }
      gradeConfuseClick(pt.code);
    }
    renderDossier(pt, meta?.guideSpec || null);
  },
  onViewChange(view) {
    $$('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  },
  onMaterialChange(mode) {
    currentMaterial = mode;
    $$('#materialSwitch button').forEach((b) => b.classList.toggle('active', b.dataset.mat === mode));
    $$('[data-imm-mat]').forEach((b) => b.classList.toggle('active', b.dataset.immMat === mode));
    syncUrlParams();
  },
  onAutoRotateChange(active) {
    autoRotate = active;
    if ($('#rotate')) $('#rotate').classList.toggle('active', active);
  },
  onTherapyChange(st) {
    syncTherapyUI(st);
  },
  onBreathTick(breath) {
    syncBreathTickUI(breath);
  },
  onShichenChange(info) {
    syncShichenUI(info);
  },
  onTourChange(status) {
    const label = status.active ? `⏸ ${status.index}/${status.total}` : ui.tour;
    if ($('#tourBtn')) {
      $('#tourBtn').textContent = label;
      $('#tourBtn').classList.toggle('active', status.active);
    }
    if ($('#immTourBtn')) {
      $('#immTourBtn').textContent = status.active ? ui.tourStop : ui.tour;
      $('#immTourBtn').classList.toggle('active', status.active);
    }
    if ($('#immTourStatus')) {
      $('#immTourStatus').hidden = !status.active;
      if (status.active && status.point) {
        $('#immTourStatus').textContent = `${channelShort(status.meridian)} ${status.index}/${status.total} · ${status.point.name}`;
      }
    }
  },
  onQuizAttempt({ point, approxCun, grade }) {
    if (grade === 'perfect') {
      quizScore += 100;
      quizStreak += 1;
    } else if (grade === 'close') {
      quizScore += 60;
      quizStreak += 1;
    } else {
      quizStreak = 0;
    }
    if ($('#quizStats')) $('#quizStats').textContent = `Điểm ${quizScore} · chuỗi ${quizStreak}`;
    if ($('#quizNextBtn')) $('#quizNextBtn').textContent = ui.nextQuiz;
    const resEl = $('#quizResult');
    if (resEl) {
      resEl.hidden = false;
      resEl.dataset.grade = grade;
      const spec = resolveGuideSpec(point, modeledByCode);
      const verdict =
        grade === 'perfect'
          ? `🎯 Đúng huyệt. Lệch ${approxCun} thốn (+100)`
          : grade === 'close'
            ? `✦ Gần. Lệch ${approxCun} thốn (+60)`
            : `↺ Lệch ${approxCun} thốn · đã hiện thước huyệt đúng`;
      resEl.innerHTML = `<strong>${verdict}</strong><span>${viText(spec?.formula || point.location)}</span>`;
    }
  },
  onError(err) {
    console.error(err);
    $('#error').hidden = false;
  },
});
{
  const links = pointLinksVi[selectedPt?.code] || { confuse: [], pair: [] };
  atlas.setStudyLinks(links.confuse, links.pair);
}

const todayKey = dateKey();
const dailyCodes = buildDailyLesson(
  Object.keys(studyNotesVi)
    .map((code) => acupointsByCode[code])
    .filter(Boolean)
    .map((point) => ({
      code: point.code,
      meridian: point.meridian,
      order: point.order,
      modeled: point.modeled,
    })),
  new Date()
);

function loadDailyProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(DAILY_KEY) || 'null');
    if (raw?.date === todayKey && Array.isArray(raw.seen)) return raw;
  } catch {
    // Ignore private-mode storage errors.
  }
  return { date: todayKey, seen: [] };
}

function markDailySeen(code) {
  const progress = loadDailyProgress();
  if (!progress.seen.includes(code)) progress.seen.push(code);
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify(progress));
  } catch {
    // Ignore private-mode storage errors.
  }
  renderDailyLesson();
}

function renderDailyLesson() {
  const progress = loadDailyProgress();
  const first = acupointsByCode[dailyCodes[0]];
  if ($('#dailyTitle')) {
    $('#dailyTitle').textContent = first
      ? `${channelTitle(first.meridian)} · 5 huyệt liên tiếp. Xong thì quiz hai huyệt dễ nhầm.`
      : 'Chưa có bộ 5 huyệt.';
  }
  if ($('#dailyCount')) $('#dailyCount').textContent = `${progress.seen.filter((code) => dailyCodes.includes(code)).length}/5`;
  if ($('#dailyPoints')) {
    $('#dailyPoints').innerHTML = dailyCodes
      .map((code) => {
        const seen = progress.seen.includes(code);
        return `<button type="button" class="link-chip ${seen ? 'pair' : ''}" data-code="${code}">${viPointName(code, acupointsByCode[code]?.name || code)}</button>`;
      })
      .join('');
    $('#dailyPoints').querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => openDailyPoint(btn.dataset.code);
    });
  }
}

function openDailyPoint(code) {
  stopConfuseQuiz(false);
  if (quizActive) setQuizMode(false);
  markDailySeen(code);
  lessonStep = dailyCodes.indexOf(code);
  atlas.selectPoint(code, { focus: true });
  const banner = $('#dailyBanner');
  if (banner) {
    banner.hidden = false;
    $('#dailyBannerText').textContent = `${lessonStep + 1}/5 · ${viPointName(code)}`;
    $('#dailyNext').textContent = lessonStep >= dailyCodes.length - 1 ? 'Quiz dễ nhầm' : 'Huyệt sau';
  }
}

function startDailyWalk() {
  if (!dailyCodes.length) return;
  $('.library')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  openDailyPoint(dailyCodes[0]);
}

function nextDailyPoint() {
  if (lessonStep >= dailyCodes.length - 1) {
    startConfuseQuiz();
    return;
  }
  openDailyPoint(dailyCodes[lessonStep + 1]);
}

function stopConfuseQuiz(restoreLabels = true) {
  confuseState = null;
  document.body.classList.remove('confuse-pending');
  if ($('#confusePanel')) $('#confusePanel').hidden = true;
  if (restoreLabels && atlas && $('#showLabels')) atlas.setShowLabels($('#showLabels').checked);
  const links = pointLinksVi[selectedPt?.code] || { confuse: [], pair: [] };
  atlas?.setStudyLinks(links.confuse, links.pair);
}

function showConfuseQuestion() {
  const question = confuseState.questions[confuseState.index];
  if (!question) {
    if ($('#confusePrompt')) {
      $('#confusePrompt').textContent = `Xong. Đúng ${confuseState.score}/${confuseState.questions.length}.`;
    }
    if ($('#confuseNextBtn')) $('#confuseNextBtn').hidden = true;
    document.body.classList.remove('confuse-pending');
    return;
  }
  confuseState.answered = false;
  document.body.classList.add('confuse-pending');
  atlas.setShowLabels(false);
  atlas.setStudyLinks([], [question.target, question.distractor]);
  if ($('#confuseStats')) $('#confuseStats').textContent = `${confuseState.index + 1}/${confuseState.questions.length}`;
  if ($('#confusePrompt')) {
    $('#confusePrompt').innerHTML = `Hai vòng đang sáng. Chạm <b>${viPointName(question.target)}</b>, đừng chạm ${viPointName(question.distractor)}.`;
  }
  if ($('#confuseHintText')) $('#confuseHintText').hidden = true;
  if ($('#confuseResult')) $('#confuseResult').hidden = true;
  if ($('#confuseNextBtn')) $('#confuseNextBtn').hidden = true;
}

function gradeConfuseClick(code) {
  const question = confuseState.questions[confuseState.index];
  if (!question) return;
  confuseState.answered = true;
  document.body.classList.remove('confuse-pending');
  const correct = code === question.target;
  if (correct) confuseState.score += 1;
  if ($('#confuseResult')) {
    $('#confuseResult').hidden = false;
    $('#confuseResult').textContent = correct
      ? `Đúng. Đó là ${viPointName(question.target)}.`
      : `Đó là ${viPointName(question.distractor)}. ${viPointName(question.target)} là vòng còn lại.`;
  }
  if ($('#confuseNextBtn')) {
    $('#confuseNextBtn').hidden = false;
    $('#confuseNextBtn').textContent = confuseState.index >= confuseState.questions.length - 1 ? 'Xong' : 'Câu sau';
  }
}

function startConfuseQuiz() {
  if (quizActive) setQuizMode(false);
  const questions = buildConfuseDeck(dailyCodes, pointLinksVi, new Set(modeledAcupoints.map((point) => point.code)));
  if (!questions.length) return;
  confuseState = { active: true, questions, index: 0, answered: false, score: 0 };
  if ($('#confusePanel')) $('#confusePanel').hidden = false;
  if ($('#dailyBanner')) $('#dailyBanner').hidden = true;
  showConfuseQuestion();
}

renderDailyLesson();
if ($('#dailyStart')) $('#dailyStart').onclick = startDailyWalk;
if ($('#dailyHeaderBtn')) $('#dailyHeaderBtn').onclick = startDailyWalk;
if ($('#dailyNext')) $('#dailyNext').onclick = nextDailyPoint;
if ($('#confuseQuizBtn')) $('#confuseQuizBtn').onclick = startConfuseQuiz;
if ($('#confuseCloseBtn')) $('#confuseCloseBtn').onclick = () => stopConfuseQuiz(true);
if ($('#confuseNextBtn')) {
  $('#confuseNextBtn').onclick = () => {
    if (!confuseState) return;
    if (confuseState.index >= confuseState.questions.length - 1) {
      stopConfuseQuiz(true);
      return;
    }
    confuseState.index += 1;
    showConfuseQuestion();
  };
}
if ($('#confuseHintBtn')) {
  $('#confuseHintBtn').onclick = () => {
    const question = confuseState?.questions[confuseState.index];
    const hint = question && studyNotesVi[question.target]?.locate;
    if (!hint || !$('#confuseHintText')) return;
    $('#confuseHintText').hidden = !$('#confuseHintText').hidden;
    $('#confuseHintText').textContent = hint;
  };
}

// ==================== TACTILE THERAPY EVENTS ====================
function toggleTherapyMode(targetMode) {
  if (!selectedPt?.modeled) return;
  const cur = atlas.getTherapyState().mode;
  const next = cur === targetMode ? 'none' : targetMode;
  atlas.setTherapyMode(next, { focus: next !== 'none' });
}

$$('[data-therapy]').forEach((btn) => {
  btn.onclick = (e) => {
    e.stopPropagation();
    toggleTherapyMode(btn.dataset.therapy);
  };
});

if ($('#therapyOffBtn')) $('#therapyOffBtn').onclick = () => atlas.setTherapyMode('none');
if ($('#stageTherapyClose')) $('#stageTherapyClose').onclick = () => atlas.setTherapyMode('none');

if ($('#needleDepthSlider')) {
  $('#needleDepthSlider').oninput = (e) => {
    atlas.setTherapyIntensity(Number(e.target.value) / 100);
  };
}
if ($('#moxaHeatSlider')) {
  $('#moxaHeatSlider').oninput = (e) => {
    atlas.setTherapyIntensity(Number(e.target.value) / 100);
  };
}
if ($('#stageTherapySlider')) {
  $('#stageTherapySlider').oninput = (e) => {
    atlas.setTherapyIntensity(Number(e.target.value) / 100);
  };
}
if ($('#deqiPulseBtn')) $('#deqiPulseBtn').onclick = () => atlas.triggerDeqiPulse();
if ($('#stageDeqiBtn')) $('#stageDeqiBtn').onclick = () => atlas.triggerDeqiPulse();

if ($('#moxaPeckBtn')) {
  $('#moxaPeckBtn').onclick = () => {
    const cur = Boolean(atlas.getTherapyState().moxaPecking);
    atlas.setMoxaPecking(!cur);
  };
}
if ($('#moxaBoostBtn')) {
  $('#moxaBoostBtn').onclick = () => {
    atlas.setTherapyIntensity(1);
  };
}
if ($('#pressPauseBtn')) $('#pressPauseBtn').onclick = () => atlas.togglePressPause();
if ($('#pressResetBtn')) $('#pressResetBtn').onclick = () => atlas.resetPressTimer();

if ($('#soundToggleBtn')) {
  $('#soundToggleBtn').onclick = () => {
    const next = !atlas.isSoundEnabled();
    atlas.setSoundEnabled(next);
    $('#soundToggleBtn').classList.toggle('active', next);
    $('#soundToggleBtn').setAttribute('aria-pressed', String(next));
    $('#soundToggleBtn').textContent = next ? ui.soundOn : ui.soundOff;
  };
}

// ==================== 24-HOUR SHICHEN DIAL / SCRUBBER ====================
function stopShichenAutoPlay() {
  if (shichenPlayTimer) {
    clearInterval(shichenPlayTimer);
    shichenPlayTimer = null;
    if ($('#shichenPlayBtn')) {
      $('#shichenPlayBtn').textContent = ui.shichenPlay;
      $('#shichenPlayBtn').classList.remove('active');
    }
  }
}

function scrubToShichen(branchIdx, { sound = true, lockRotation = true } = {}) {
  if (quizActive) setQuizMode(false);
  if (scope === 'favorites') {
    scope = 'model';
    $$('#scope button').forEach((x) => x.classList.toggle('active', x.dataset.scope === 'model'));
    $('#regionSection').hidden = false;
  }
  region = '全部';
  query = '';
  if ($('#search')) $('#search').value = '';
  $('#regions').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.region === '全部'));

  const info = getShichenByIndex(branchIdx);
  channelFilter = info.meridian;
  atlas.setFilter({ scope, region: '全部', query: '', channel: channelFilter });
  atlas.setShichenBranch(info.branchIdx, { highlightMeridian: true, lockRotation, sound });
  renderPointList();
}

function setShichenPopoverOpen(open) {
  const pop = $('#shichenPopover');
  if (!pop) return;
  const next = Boolean(open);
  pop.hidden = !next;
  if ($('#shichenBtn')) {
    $('#shichenBtn').setAttribute('aria-expanded', String(next));
    $('#shichenBtn').classList.toggle('active', next);
  }
  if ($('#stageShichenToggle')) $('#stageShichenToggle').classList.toggle('active', next);
  if ($('#immShichenBtn')) $('#immShichenBtn').classList.toggle('active', next);
  if (!next) stopShichenAutoPlay();
}

if ($('#shichenBtn')) {
  $('#shichenBtn').onclick = () => {
    const isHidden = $('#shichenPopover')?.hidden;
    setShichenPopoverOpen(isHidden);
    if (isHidden) scrubToShichen(currentShichenIdx, { sound: true });
  };
}
if ($('#stageShichenToggle')) {
  $('#stageShichenToggle').onclick = () => setShichenPopoverOpen($('#shichenPopover')?.hidden);
}
if ($('#immShichenBtn')) {
  $('#immShichenBtn').onclick = () => setShichenPopoverOpen($('#shichenPopover')?.hidden);
}
if ($('#openDialFromDossier')) {
  $('#openDialFromDossier').onclick = () => {
    setShichenPopoverOpen(true);
    const meta = channelMeta[selectedPt?.meridian];
    if (meta && meta.branchIdx >= 0) {
      scrubToShichen(meta.branchIdx, { sound: true });
    }
  };
}
if ($('#shichenCloseBtn')) $('#shichenCloseBtn').onclick = () => setShichenPopoverOpen(false);

if ($('#shichenSlider')) {
  $('#shichenSlider').oninput = (e) => {
    stopShichenAutoPlay();
    scrubToShichen(Number(e.target.value), { sound: true });
  };
}

$$('#shichenBranches button').forEach((btn) => {
  btn.onclick = () => {
    stopShichenAutoPlay();
    scrubToShichen(Number(btn.dataset.branch), { sound: true });
  };
});

if ($('#shichenNowBtn')) {
  $('#shichenNowBtn').onclick = () => {
    stopShichenAutoPlay();
    const live = getCurrentShichenMeridian();
    scrubToShichen(live.branchIdx, { sound: true, lockRotation: false });
  };
}

if ($('#shichenPlayBtn')) {
  $('#shichenPlayBtn').onclick = () => {
    if (shichenPlayTimer) {
      stopShichenAutoPlay();
      return;
    }
    $('#shichenPlayBtn').textContent = ui.shichenStop;
    $('#shichenPlayBtn').classList.add('active');
    const step = () => {
      const nextIdx = (currentShichenIdx + 1) % 12;
      scrubToShichen(nextIdx, { sound: true });
    };
    step();
    shichenPlayTimer = setInterval(step, 1800);
  };
}

// ==================== CLASSIC POINT COMBOS ====================
function setActiveCombo(comboId) {
  activeComboId = comboId;
  const combo = classicCombos.find((c) => c.id === comboId) || null;
  $$('#comboPills .combo-pill').forEach((b) => b.classList.toggle('active', b.dataset.combo === comboId));
  if ($('#clearComboBtn')) $('#clearComboBtn').hidden = !combo;
  const noteEl = $('#comboNote');
  if (noteEl) {
    noteEl.hidden = !combo;
    if (combo) {
      const pointButtons = combo.codes
        .map((code) => `<button class="combo-jump" data-code="${code}" type="button">${viPointName(code, acupointsByCode[code]?.name || code)} ${code}</button>`)
        .join('');
      noteEl.innerHTML = `<div class="combo-jumps">${pointButtons}</div><small class="combo-micro-note">${viProse(combo.note)}</small>`;
      noteEl.querySelectorAll('.combo-jump').forEach((btn) => {
        btn.onclick = () => atlas.selectPoint(btn.dataset.code, { focus: true });
      });
    }
  }
  if (combo) {
    if (channelFilter !== '全部' || region !== '全部' || scope === 'favorites') {
      channelFilter = '全部';
      region = '全部';
      if (scope === 'favorites') {
        scope = 'model';
        $$('#scope button').forEach((x) => x.classList.toggle('active', x.dataset.scope === 'model'));
      }
      $('#regions').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.region === '全部'));
      atlas.setFilter({ channel: '全部', region: '全部', scope });
    }
    atlas.setComboCodes(combo.codes);
    const firstPt = modeledByCode[combo.codes[0]];
    if (firstPt) {
      atlas.selectPoint(firstPt.code, { focus: false });
      const prefersBack = combo.codes.every((c) => modeledByCode[c]?.view === 'back');
      atlas.setView(prefersBack ? 'back' : 'front');
    }
  } else {
    atlas.setComboCodes([]);
  }
  syncMeridianPills();
}

$$('#comboPills .combo-pill').forEach((btn) => {
  btn.onclick = () => {
    const id = btn.dataset.combo;
    setActiveCombo(activeComboId === id ? null : id);
  };
});
if ($('#clearComboBtn')) $('#clearComboBtn').onclick = () => setActiveCombo(null);

// 右侧档案双分页切换
$$('.dossier-tabs button').forEach((tabBtn) => {
  tabBtn.onclick = () => {
    const target = tabBtn.dataset.dtab;
    $$('.dossier-tabs button').forEach((b) => {
      const active = b === tabBtn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    if ($('#dtabLocate')) $('#dtabLocate').hidden = target !== 'locate';
    if ($('#dtabFlow')) $('#dtabFlow').hidden = target !== 'flow';
  };
});

// 穴位收藏按钮
if ($('#favPointBtn')) {
  $('#favPointBtn').onclick = () => {
    if (!selectedPt) return;
    if (favoritesSet.has(selectedPt.code)) favoritesSet.delete(selectedPt.code);
    else favoritesSet.add(selectedPt.code);
    saveFavorites(favoritesSet);
    atlas.setFilter({ favoritesSet });
    syncFavUI();
    renderPointList();
  };
}

// 循经漫游触发
function toggleMeridianTour() {
  if (atlas.isTourActive()) {
    atlas.stopTour();
    return;
  }
  stopShichenAutoPlay();
  if (quizActive) setQuizMode(false);
  if ($('#showGuide') && !$('#showGuide').checked) {
    $('#showGuide').checked = true;
    atlas.setShowGuide(true);
  }
  const targetMeridian = channelFilter !== '全部' ? channelFilter : selectedPt?.meridian || '手太阴肺经';
  atlas.startTour(targetMeridian, 3900);
}
if ($('#tourBtn')) $('#tourBtn').onclick = toggleMeridianTour;
if ($('#immTourBtn')) $('#immTourBtn').onclick = toggleMeridianTour;

// 3D 寻穴实测模式
function buildQuizDeck() {
  const shuffle = (arr) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const keyPts = shuffle(modeledAcupoints.filter((p) => p.important));
  const restPts = shuffle(modeledAcupoints.filter((p) => !p.important));
  return [...keyPts, ...restPts];
}

function nextQuizQuestion() {
  if (!quizDeck.length) quizDeck = buildQuizDeck();
  quizCurrentPt = quizDeck.shift();
  if (!quizCurrentPt) return;
  if ($('#quizPrompt')) {
    $('#quizPrompt').innerHTML = `Chạm vị trí: <b>${viPointName(quizCurrentPt.code, quizCurrentPt.name)}</b> <small>${quizCurrentPt.code}</small> · <span>${channelTitle(quizCurrentPt.meridian)} (${regionLabel(quizCurrentPt.region)})</span>`;
  }
  if ($('#quizHintText')) $('#quizHintText').hidden = true;
  if ($('#quizResult')) $('#quizResult').hidden = true;
  if ($('#quizNextBtn')) $('#quizNextBtn').textContent = ui.skip;
  atlas.startQuizQuestion(quizCurrentPt.code);
}

function setQuizMode(enable) {
  if (enable) stopConfuseQuiz(false);
  quizActive = Boolean(enable);
  document.body.classList.toggle('quiz-active', quizActive);
  if ($('#quizToggleBtn')) {
    $('#quizToggleBtn').setAttribute('aria-pressed', String(quizActive));
    $('#quizToggleBtn').classList.toggle('active', quizActive);
  }
  if ($('#quizPanel')) $('#quizPanel').hidden = !quizActive;

  if (quizActive) {
    stopShichenAutoPlay();
    setShichenPopoverOpen(false);
    atlas.setTherapyMode('none');
    atlas.stopTour();
    setActiveCombo(null);
    if (scope !== 'model' || channelFilter !== '全部' || region !== '全部' || query !== '') {
      scope = 'model';
      channelFilter = '全部';
      region = '全部';
      query = '';
      $('#search').value = '';
      $$('#scope button').forEach((x) => x.classList.toggle('active', x.dataset.scope === 'model'));
      $('#regionSection').hidden = false;
      $('#regions').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.region === '全部'));
      atlas.setFilter({ scope, channel: '全部', region: '全部', query: '' });
      renderPointList();
    }
    if (!quizDeck.length) quizDeck = buildQuizDeck();
    nextQuizQuestion();
  } else {
    atlas.clearQuiz();
  }
}

if ($('#quizToggleBtn')) $('#quizToggleBtn').onclick = () => setQuizMode(!quizActive);
if ($('#quizCloseBtn')) $('#quizCloseBtn').onclick = () => setQuizMode(false);
if ($('#quizNextBtn')) $('#quizNextBtn').onclick = () => nextQuizQuestion();
if ($('#quizHintBtn')) {
  $('#quizHintBtn').onclick = () => {
    if (!quizCurrentPt || !$('#quizHintText')) return;
    const spec = resolveGuideSpec(quizCurrentPt, modeledByCode);
    const loc = getLocatingMethod(quizCurrentPt.code);
    $('#quizHintText').hidden = !$('#quizHintText').hidden;
    $('#quizHintText').textContent = spec
      ? `${loc?.posture ? viText(loc.posture) + ' · ' : ''}${viText(spec.formula)}`
      : viText(quizCurrentPt.location);
  };
}

// 部位与经脉筛选
$('#regions').querySelectorAll('button').forEach((b) => {
  b.onclick = () => {
    region = b.dataset.region;
    $('#regions').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    atlas.setFilter({ region });
    renderPointList();
    if (region === '背部') atlas.setView('back');
    else if (region === '头颈') atlas.setView('head');
    else if (region === '足部') atlas.setView('foot');
    else if (region === '手部') atlas.setView('hand');
    else atlas.setView('front');
  };
});

function applyChannelSelection(nextChannel) {
  stopShichenAutoPlay();
  channelFilter = nextChannel;
  atlas.setFilter({ channel: channelFilter });
  if (channelFilter !== '全部') {
    const meta = channelMeta[channelFilter];
    if (meta && meta.branchIdx >= 0) {
      atlas.setShichenBranch(meta.branchIdx, { highlightMeridian: false, lockRotation: true });
    }
  }
  renderPointList();
  if (channelFilter !== '全部') {
    const first = modeledAcupoints.find((p) => p.meridian === channelFilter);
    if (first && selectedPt?.meridian !== channelFilter) {
      atlas.selectPoint(first.id, { focus: false });
      const backMeridian = first.view === 'back';
      atlas.setView(backMeridian ? 'back' : 'front');
    }
  }
}

$('#meridianPills').querySelectorAll('button').forEach((b) => {
  b.onclick = () => applyChannelSelection(b.dataset.channel);
});

if ($('#immMeridian')) {
  $('#immMeridian').onchange = (e) => applyChannelSelection(e.target.value);
}

$('#search').oninput = (e) => {
  query = e.target.value.trim();
  atlas.setFilter({ query });
  renderPointList();
};

$('#scope').querySelectorAll('button').forEach((b) => {
  b.onclick = () => {
    scope = b.dataset.scope;
    $('#scope').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    $('#regionSection').hidden = scope === 'catalog';
    atlas.setFilter({ scope, favoritesSet });
    renderDossier(selectedPt);
  };
});

$('#clear').onclick = () => {
  stopShichenAutoPlay();
  region = '全部';
  query = '';
  channelFilter = '全部';
  classFilter = 'all';
  $('#search').value = '';
  $('#classFilters')?.querySelectorAll('button').forEach((btn) => btn.classList.toggle('active', btn.dataset.class === 'all'));
  setActiveCombo(null);
  if (scope === 'favorites') {
    scope = 'model';
    $$('#scope button').forEach((x) => x.classList.toggle('active', x.dataset.scope === 'model'));
    $('#regionSection').hidden = false;
  }
  $('#regions').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.region === '全部'));
  atlas.setFilter({ scope, region, query, channel: channelFilter });
  renderPointList();
  atlas.setView('front');
};

$('#previous').onclick = () => {
  const sib = getSiblings();
  const i = sib.findIndex((p) => p.id === selectedPt.id);
  if (i > 0) atlas.selectPoint(sib[i - 1].id, { focus: true });
};

$('#next').onclick = () => {
  const sib = getSiblings();
  const i = sib.findIndex((p) => p.id === selectedPt.id);
  if (i >= 0 && i < sib.length - 1) atlas.selectPoint(sib[i + 1].id, { focus: true });
};

$('#sideChoice').onchange = () => atlas.setSide(Number($('#sideChoice').value));
$('#effectExamples').querySelectorAll('button').forEach((b) => {
  b.onclick = () => {
    $('#clear').click();
    atlas.selectPoint(b.dataset.code, { focus: true });
  };
});

$('#showEffects').onchange = () => atlas.setShowEffects($('#showEffects').checked);
$('#pauseEffects').onclick = () => {
  effectPaused = !effectPaused;
  atlas.setEffectPaused(effectPaused);
  $('#pauseEffects').textContent = effectPaused ? ui.effectsResume : ui.effectsPause;
};
$('#fitEffects').onclick = () => atlas.frameEffects();

const triggerGuideReplay = () => {
  if ($('#showGuide') && !$('#showGuide').checked) $('#showGuide').checked = true;
  atlas.replayGuide();
};
if ($('#showGuide')) $('#showGuide').onchange = () => atlas.setShowGuide($('#showGuide').checked);
if ($('#replayGuide')) $('#replayGuide').onclick = triggerGuideReplay;
if ($('#cardReplayGuide')) $('#cardReplayGuide').onclick = triggerGuideReplay;

if ($('#sharePoint')) {
  $('#sharePoint').onclick = async () => {
    syncUrlParams();
    try {
      await navigator.clipboard.writeText(location.href);
      $('#sharePoint').textContent = '✓';
      $('#sharePoint').classList.add('copied');
      setTimeout(() => {
        $('#sharePoint').textContent = '🔗';
        $('#sharePoint').classList.remove('copied');
      }, 1600);
    } catch {
      prompt(ui.shareFail, location.href);
    }
  };
}

$$('[data-view]').forEach((b) => (b.onclick = () => atlas.setView(b.dataset.view)));
$$('#materialSwitch button').forEach((b) => (b.onclick = () => atlas.setBodyMaterial(b.dataset.mat)));
$$('[data-imm-mat]').forEach((b) => (b.onclick = () => atlas.setBodyMaterial(b.dataset.immMat)));
$('#reset').onclick = () => atlas.setView('front');
$('#plus').onclick = () => atlas.zoom(0.78);
$('#minus').onclick = () => atlas.zoom(1.25);
$('#rotate').onclick = () => atlas.setAutoRotate(!autoRotate);
if ($('#showLabels')) $('#showLabels').onchange = () => atlas.setShowLabels($('#showLabels').checked);
if ($('#showLines')) $('#showLines').onchange = () => atlas.setShowLines($('#showLines').checked);
if ($('#showWire')) $('#showWire').onchange = (e) => atlas.setShowWire(e.target.checked);
$('#focus').onclick = () => atlas.focusPoint();

// ⇄ 宽屏舞台（一键收起左右栏，保留顶栏与舞台全量 HUD）
const wideStageBtn = $('#wideStageBtn');
function setWideStage(enable) {
  wideStage = Boolean(enable);
  document.body.classList.toggle('wide-stage', wideStage);
  if (wideStageBtn) {
    wideStageBtn.setAttribute('aria-pressed', String(wideStage));
    wideStageBtn.classList.toggle('active', wideStage);
    wideStageBtn.textContent = wideStage ? ui.wideOpen : ui.wide;
  }
}
if (wideStageBtn) {
  wideStageBtn.onclick = () => setWideStage(!wideStage);
}

// ⛶ 沉浸探索
const immersiveButton = $('#immersive');
const setImmersive = (value) => {
  const nextVal = Boolean(value);
  document.body.classList.toggle('immersive', nextVal);
  if ($('#immersiveDock')) $('#immersiveDock').hidden = !nextVal;
  if (immersiveButton) {
    immersiveButton.setAttribute('aria-pressed', String(nextVal));
    immersiveButton.textContent = nextVal ? ui.immersiveExit : ui.immersive;
  }
};

if (immersiveButton) {
  immersiveButton.onclick = () => setImmersive(!document.body.classList.contains('immersive'));
}
if ($('#immExitBtn')) {
  $('#immExitBtn').onclick = () => setImmersive(false);
}

if ($('#sheetClose')) {
  $('#sheetClose').onclick = () => document.body.classList.remove('sheet-open');
}
$$('.mobile-nav button').forEach((btn) => {
  btn.onclick = () => {
    const nav = btn.dataset.nav;
    if (nav === 'library') {
      document.body.classList.remove('sheet-open');
      $('.library')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (nav === 'search') {
      document.body.classList.remove('sheet-open');
      $('.library')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('#search')?.focus();
    } else if (nav === 'sheet') {
      document.body.classList.add('sheet-open');
    } else if (nav === 'note') {
      document.body.classList.remove('sheet-open');
      $('footer')?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  };
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if ($('#shichenPopover') && !$('#shichenPopover').hidden) setShichenPopoverOpen(false);
    else if (atlas.getTherapyState().mode !== 'none') atlas.setTherapyMode('none');
    else if (quizActive) setQuizMode(false);
    else if (document.body.classList.contains('immersive')) setImmersive(false);
    else if (wideStage) setWideStage(false);
  }
  if (document.activeElement === $('#search')) return;
  if (e.key === '/') {
    e.preventDefault();
    $('#search')?.focus();
  } else if (e.key === 'ArrowLeft') {
    $('#previous')?.click();
  } else if (e.key === 'ArrowRight') {
    $('#next')?.click();
  }
});
