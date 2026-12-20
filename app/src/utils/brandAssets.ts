import { ImageSourcePropType } from 'react-native';

export const BRAND_LOGO_IMG = require('../../assets/kamm-wala-new-logo.gif');
export const BRAND_ICON_IMG = require('../../assets/icon.jpg');
export const HERO_DEFAULT_IMG = require('../../assets/hero-banner.jpg');
export const ABOUT_DEFAULT_IMG = require('../../assets/about-banner.jpg');
export const CAT_ELECTRICAL_IMG = require('../../assets/cat-electrical.jpg');
export const CAT_PLUMBING_IMG = require('../../assets/cat-plumbing.jpg');
export const CAT_PROJECTS_IMG = require('../../assets/cat-projects.jpg');

/**
 * Resolves the best ImageSourcePropType for a category or service card.
 */
export function getServiceImageSource(
  customImage?: string,
  categoryId?: string,
  categoryName?: string
): ImageSourcePropType {
  if (customImage && customImage.trim().length > 0) {
    return { uri: customImage.trim() };
  }
  const key = `${categoryId || ''} ${categoryName || ''}`.toLowerCase();
  if (key.includes('plumb') || key.includes('bath') || key.includes('water') || key.includes('pipe')) {
    return CAT_PLUMBING_IMG;
  }
  if (
    key.includes('paint') ||
    key.includes('carpen') ||
    key.includes('renovat') ||
    key.includes('large') ||
    key.includes('project') ||
    key.includes('tile')
  ) {
    return CAT_PROJECTS_IMG;
  }
  return CAT_ELECTRICAL_IMG;
}

/**
 * Resolves a banner image (custom URL/data-URI or matched local category banner).
 */
export function getBannerImageSource(
  imageUrl?: string,
  categoryId?: string,
  title?: string
): ImageSourcePropType {
  if (imageUrl && imageUrl.trim().length > 0) {
    return { uri: imageUrl.trim() };
  }
  const key = `${categoryId || ''} ${title || ''}`.toLowerCase();
  if (key.includes('plumb') || key.includes('leak')) return CAT_PLUMBING_IMG;
  if (key.includes('paint') || key.includes('festive') || key.includes('carpen') || key.includes('project')) {
    return CAT_PROJECTS_IMG;
  }
  if (key.includes('electr') || key.includes('ac') || key.includes('fan')) {
    return CAT_ELECTRICAL_IMG;
  }
  return HERO_DEFAULT_IMG;
}
