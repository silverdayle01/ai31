import React from 'react';
import { RecipeIngredient, Food } from '../types';
import { extractNutrientBreakdown } from '../services/ai/replacement-service';
import {
  SUB_ALLERGENS_MAP_HE,
  ALLERGEN_KEYWORD_RULES,
  matchesKeyword,
  getDerivedAllergensForIngredient
} from '../utils/allergenUtils';

export {
  SUB_ALLERGENS_MAP_HE,
  ALLERGEN_KEYWORD_RULES,
  matchesKeyword,
  getDerivedAllergensForIngredient
};

interface IngredientContributionBadgesProps {
  ing: RecipeIngredient;
  compact?: boolean;
  dbFood?: Food | null;
  allergens?: any[];
}

interface BadgeTooltipProps {
  badge: React.ReactNode;
  title: string;
  description: string;
  colorClass?: string;
}

const BadgeWithTooltip: React.FC<BadgeTooltipProps> = ({
  badge,
  title,
  description,
}) => {
  return (
    <div className="relative group/badge inline-flex items-center" title={`${title}: ${description}`}>
      <div className="cursor-default">{badge}</div>
      {/* Floating Tooltip Bubble on Hover */}
      <div className="absolute bottom-full mb-1.5 right-1/2 translate-x-1/2 hidden group-hover/badge:flex flex-col w-56 p-2.5 bg-stone-900 text-white text-[11px] rounded-lg shadow-2xl z-[9999] pointer-events-none transition-all duration-150 animate-in fade-in zoom-in-95 border border-stone-700/80">
        <div className="font-bold text-amber-300 border-b border-stone-700 pb-1 mb-1 flex items-center justify-between">
          <span>{title}</span>
        </div>
        <div className="text-stone-200 leading-snug font-normal text-[10px]">
          {description}
        </div>
        {/* Tooltip Arrow */}
        <div className="absolute top-full right-1/2 translate-x-1/2 border-4 border-transparent border-t-stone-900" />
      </div>
    </div>
  );
};

export const IngredientContributionBadges: React.FC<IngredientContributionBadgesProps> = ({ ing, dbFood, allergens }) => {
  const nutrients = extractNutrientBreakdown(ing);

  // Red sticker thresholds for solid food (per 100g) according to Israeli Reform
  const isHighSugar = nutrients.sugar >= 13.5;
  const isHighSodium = nutrients.sodium >= 500;
  const isHighSatFat = nutrients.saturatedFat >= 5.0;

  if (!isHighSugar && !isHighSodium && !isHighSatFat) {
    return null;
  }

  return (
    <div
      className="inline-flex flex-wrap items-center gap-1 my-0.5 leading-none"
      style={{ fontFamily: 'Arial, "Helvetica Neue", Helvetica, sans-serif' }}
    >
      {/* Sugar Indicator - High Sugar */}
      {isHighSugar && (
        <span
          className="text-[11.5px] font-semibold px-2 py-0.5 h-[20px] rounded-md bg-rose-50 text-rose-800 border border-rose-200/90 flex items-center gap-1 shrink-0 shadow-2xs cursor-default leading-none"
          title={`רכיב עתיר סוכר (${nutrients.sugar.toFixed(1)} גרם ל-100 גרם)`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
          <span>סוכר גבוה</span>
          <span className="text-[10.5px] font-normal text-rose-700/90">({nutrients.sugar.toFixed(1)}ג׳/100ג׳)</span>
        </span>
      )}

      {/* Sodium Indicator - High Sodium */}
      {isHighSodium && (
        <span
          className="text-[11.5px] font-semibold px-2 py-0.5 h-[20px] rounded-md bg-red-50 text-red-800 border border-red-200/90 flex items-center gap-1 shrink-0 shadow-2xs cursor-default leading-none"
          title={`רכיב עתיר נתרן (${Math.round(nutrients.sodium)} מ"ג ל-100 גרם)`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
          <span>נתרן גבוה</span>
          <span className="text-[10.5px] font-normal text-red-700/90">({Math.round(nutrients.sodium)}מ״ג/100ג׳)</span>
        </span>
      )}

      {/* Saturated Fat Indicator - High Sat Fat */}
      {isHighSatFat && (
        <span
          className="text-[11.5px] font-semibold px-2 py-0.5 h-[20px] rounded-md bg-amber-50 text-amber-900 border border-amber-200/90 flex items-center gap-1 shrink-0 shadow-2xs cursor-default leading-none"
          title={`רכיב עתיר שומן רווי (${nutrients.saturatedFat.toFixed(1)} גרם ל-100 גרם)`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
          <span>שומן רווי גבוה</span>
          <span className="text-[10.5px] font-normal text-amber-800/90">({nutrients.saturatedFat.toFixed(1)}ג׳/100ג׳)</span>
        </span>
      )}
    </div>
  );
};

