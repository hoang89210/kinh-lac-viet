/**
 * Vietnamese UI dictionary for Kinh Lạc Việt Visualize.
 *
 * Phase 1 covers site chrome only. Point names, locating prose, symptom
 * keywords, and classic-combo notes stay in the upstream Chinese dataset.
 * Educational reference only — not clinical advice.
 */

export const uiTermsVi = {
  appName: 'Kinh Lạc',
  appSub: 'VIỆT · 3D ATLAS',
  product: 'Kinh Lạc Việt Visualize',
  disclaimer: 'Chỉ để học và minh họa 3D. Không dùng để chẩn đoán, châm cứu hay điều trị.',
  sourceNote: 'Tên và mô tả huyệt vẫn là bản gốc tiếng Trung.',
  all: 'Tất cả',
  allMeridians: 'Mười bốn kinh và kỳ huyệt',
  meridians: 'Mười bốn kinh',
  regions: 'Vùng cơ thể',
  searchPlaceholder: 'Mã / Hán Việt / triệu chứng (LI4, đau răng)',
  searchLabel: 'Tìm huyệt hoặc triệu chứng',
  reset: '↺ Đặt lại',
  resetTitle: 'Xóa mọi bộ lọc',
  scopeModel: 'Huyệt 3D',
  scopeCatalog: 'Toàn mục',
  scopeFav: '★ Đã lưu',
  libraryEyebrow: 'Tìm kinh, tìm huyệt',
  live3d: '3D trực tiếp',
  materialGroup: 'Chất liệu mô hình',
  jade: 'Ngọc',
  bronze: 'Đồng',
  xray: 'X-quang',
  ivory: 'Ngà',
  jadeTitle: 'Ngọc thanh bán trong',
  bronzeTitle: 'Đồng nhân thiên thánh',
  xrayTitle: 'Xuyên thấu kinh mạch',
  ivoryTitle: 'Tượng ngà y khoa',
  quiz: '🎯 Đo mù',
  quizTitle: 'Ẩn nhãn, chạm trên mô hình để thử vị trí',
  wide: '⇄ Sân rộng',
  wideOpen: '⇄ Mở panel',
  wideTitle: 'Thu hai cột, mở rộng sân 3D',
  immersive: '⛶ Toàn màn',
  immersiveExit: '↙ Thoát',
  github: '★ GitHub',
  githubTitle: 'Mã nguồn',
  shichen: 'Tử ngọ',
  shichenOpen: 'Mở đĩa mười hai giờ',
  shichenPlay: '▶ Diễn giờ',
  shichenStop: '⏸ Dừng',
  shichenNow: '↺ Giờ này',
  shichenNowTitle: 'Về đúng giờ hiện tại',
  shichenClose: 'Đóng đĩa giờ',
  tour: '▶ Dọc kinh',
  tourStop: '⏸ Dừng',
  rotate: '⟳ Xoay',
  focus: '🎯 Lấy nét',
  no3d: 'Không 3D',
  favorite: 'Lưu huyệt này',
  favorited: 'Đã lưu, bấm để bỏ',
  share: 'Sao chép liên kết',
  shareFail: 'Sao chép liên kết huyệt này:',
  soundOn: '🔊 Âm',
  soundOff: '🔇 Tắt',
  therapySim: 'Mô phỏng học tập',
  therapyNote: 'Không phải hướng dẫn điều trị',
  therapyHide: '✕ Thu',
  needle: '🪡 Kim',
  moxa: '🔥 Cứu',
  press: '👍 Ấn',
  needleHud: '🪡 Kim',
  moxaHud: '🔥 Cứu',
  pressHud: '👍 Ấn',
  deqi: '⚡ Sóng',
  pause: '⏸ Tạm dừng',
  resume: '▶ Tiếp',
  effectsPause: 'Tạm dừng',
  effectsResume: 'Tiếp',
  landmark: 'Mốc',
  landmarkJump: 'Nhảy tới huyệt mốc',
  quizDrop: 'Chạm để đánh dấu vị trí',
  hoverLocate: 'Tư thế',
  important: 'Trọng điểm',
  catalogOnly: 'Chỉ mục lục',
  catalog: 'Mục lục',
  unmodeled: 'Chưa có mô hình',
  bilateral: 'Hai bên',
  midline: 'Đường giữa',
  emptyFav: 'Chưa lưu huyệt · bấm ☆ để thêm',
  emptySearch: 'Không khớp · thử LI4, Hợp Cốc hoặc đau răng',
  webglError: 'Trình duyệt chưa bật WebGL. Vẫn tìm được huyệt trong danh sách.',
  replay: '↺ Xem lại',
  clearCombo: '✕ Xóa',
  hint: '💡 Gợi ý',
  skip: 'Bỏ qua →',
  nextQuiz: 'Câu sau →',
  who: 'Chuẩn WHO ↗',
};

export const regionOptions = [
  { id: '全部', label: 'Tất cả' },
  { id: '头颈', label: 'Đầu cổ' },
  { id: '躯干', label: 'Thân' },
  { id: '背部', label: 'Lưng' },
  { id: '上肢', label: 'Tay' },
  { id: '手部', label: 'Bàn tay' },
  { id: '下肢', label: 'Chân' },
  { id: '足部', label: 'Bàn chân' },
];

const regionNamesVi = {
  全部: 'Tất cả',
  头颈: 'Đầu cổ',
  躯干: 'Thân',
  背部: 'Lưng',
  上肢: 'Tay',
  手部: 'Bàn tay',
  下肢: 'Chân',
  足部: 'Bàn chân',
  未建模: 'Chưa có mô hình',
};

export const channelMetaVi = {
  手太阴肺经: { short: 'Phế', name: 'Thủ Thái Âm Phế', element: 'Kim · âm', shichen: 'Dần 03:00–05:00' },
  手阳明大肠经: { short: 'Đại tr.', name: 'Thủ Dương Minh Đại Trường', element: 'Kim · dương', shichen: 'Mão 05:00–07:00' },
  足阳明胃经: { short: 'Vị', name: 'Túc Dương Minh Vị', element: 'Thổ · dương', shichen: 'Thìn 07:00–09:00' },
  足太阴脾经: { short: 'Tỳ', name: 'Túc Thái Âm Tỳ', element: 'Thổ · âm', shichen: 'Tỵ 09:00–11:00' },
  手少阴心经: { short: 'Tâm', name: 'Thủ Thiếu Âm Tâm', element: 'Hỏa · âm', shichen: 'Ngọ 11:00–13:00' },
  手太阳小肠经: { short: 'Tiểu tr.', name: 'Thủ Thái Dương Tiểu Trường', element: 'Hỏa · dương', shichen: 'Mùi 13:00–15:00' },
  足太阳膀胱经: { short: 'B.quang', name: 'Túc Thái Dương Bàng Quang', element: 'Thủy · dương', shichen: 'Thân 15:00–17:00' },
  足少阴肾经: { short: 'Thận', name: 'Túc Thiếu Âm Thận', element: 'Thủy · âm', shichen: 'Dậu 17:00–19:00' },
  手厥阴心包经: { short: 'T.bào', name: 'Thủ Quyết Âm Tâm Bào', element: 'Tướng hỏa · âm', shichen: 'Tuất 19:00–21:00' },
  手少阳三焦经: { short: 'Tam tiêu', name: 'Thủ Thiếu Dương Tam Tiêu', element: 'Tướng hỏa · dương', shichen: 'Hợi 21:00–23:00' },
  足少阳胆经: { short: 'Đởm', name: 'Túc Thiếu Dương Đởm', element: 'Mộc · dương', shichen: 'Tý 23:00–01:00' },
  足厥阴肝经: { short: 'Can', name: 'Túc Quyết Âm Can', element: 'Mộc · âm', shichen: 'Sửu 01:00–03:00' },
  督脉: { short: 'Đốc', name: 'Đốc mạch', element: 'Biển dương', shichen: 'Kỳ kinh · dọc sống' },
  任脉: { short: 'Nhâm', name: 'Nhâm mạch', element: 'Biển âm', shichen: 'Kỳ kinh · tổng âm' },
  经外奇穴: { short: 'Kỳ', name: 'Huyệt kỳ ngoài kinh', element: 'Ngoài kinh', shichen: 'Kỳ huyệt kinh nghiệm' },
};

const elementVi = {
  '金 · 阴经': 'Kim · âm',
  '金 · 阳经': 'Kim · dương',
  '土 · 阳经': 'Thổ · dương',
  '土 · 阴经': 'Thổ · âm',
  '火 · 阴经': 'Hỏa · âm',
  '火 · 阳经': 'Hỏa · dương',
  '水 · 阳经': 'Thủy · dương',
  '水 · 阴经': 'Thủy · âm',
  '相火 · 阴经': 'Tướng hỏa · âm',
  '相火 · 阳经': 'Tướng hỏa · dương',
  '木 · 阳经': 'Mộc · dương',
  '木 · 阴经': 'Mộc · âm',
  '阳脉之海': 'Biển dương',
  '阴脉之海': 'Biển âm',
  '经外选录': 'Ngoài kinh',
  '奇穴': 'Kỳ huyệt',
};

const organVi = {
  胆: 'Đởm',
  肝: 'Can',
  肺: 'Phế',
  大肠: 'Đại trường',
  胃: 'Vị',
  脾: 'Tỳ',
  心: 'Tâm',
  小肠: 'Tiểu trường',
  膀胱: 'Bàng quang',
  肾: 'Thận',
  心包: 'Tâm bào',
  三焦: 'Tam tiêu',
};

const branchVi = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

export function regionLabel(id) {
  return regionNamesVi[id] || id || '';
}

export function channelShort(name) {
  return channelMetaVi[name]?.short || name || '';
}

export function channelTitle(name) {
  return channelMetaVi[name]?.name || name || '';
}

export function channelElement(nameOrElement) {
  return channelMetaVi[nameOrElement]?.element || elementVi[nameOrElement] || nameOrElement || '';
}

export function channelShichen(name) {
  return channelMetaVi[name]?.shichen || '';
}

export function elementLabel(element) {
  return elementVi[element] || element || '';
}

export function branchLabel(branchIdx) {
  const idx = Number(branchIdx);
  return branchVi[idx] || '';
}

export function organLabel(organ) {
  return organVi[organ] || organ || '';
}

export function needleStatus(pct) {
  if (pct >= 80) return `Mô phỏng ${pct}% · sóng`;
  if (pct >= 50) return `${pct}% · xoay`;
  if (pct >= 20) return `${pct}% · vào da`;
  return `${pct}% · chờ`;
}

export function moxaStatus(pct) {
  if (pct >= 85) return `Mô phỏng ${pct}% · nóng`;
  if (pct >= 55) return `${pct}% · ấm`;
  return `${pct}% · hé ấm`;
}

export function breathLabel(phase) {
  if (phase === 'inhale') return 'Hít vào · chạm nhẹ';
  if (phase === 'press') return 'Ấn · giữ nhịp';
  if (phase === 'exhale') return 'Thở ra · buông';
  if (phase === 'done') return 'Xong';
  return '';
}
