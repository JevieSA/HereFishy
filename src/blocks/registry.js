import WeatherBlock from './WeatherBlock';
import AiAssistantBlock from './AiAssistantBlock';

export const DashboardBlocks = [
  {
    id: 'weather',
    title: 'Weather & Conditions',
    description: 'Live Open-Meteo weather, wind, barometric pressure trend, and moon phase.',
    component: WeatherBlock,
  },
  {
    id: 'ai-assistant',
    title: 'Ask AI Guide',
    description: 'Ask your connected AI provider for bait, dip, and rig suggestions.',
    component: AiAssistantBlock,
  },
];
