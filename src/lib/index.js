/**
 * Public entry point for Kinh Lạc Việt Visualize.
 * Combines pure acupoint/Renji data helpers, the reusable Three.js stage engine,
 * and the <acupoint-3d-atlas> Custom Element.
 */
export * from '../data/index.js';
export { resolveGuideSpec, ANATOMICAL_LANDMARKS } from '../scene/locating-guide.js';
export { mountAcupointAtlas, MATERIAL_MODES, CAMERA_VIEWS, THERAPY_MODES } from '../scene/atlas-scene.js';
export { Acupoint3DAtlasElement, registerAcupointViewer } from './acupoint-viewer.js';
