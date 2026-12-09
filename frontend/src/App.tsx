import { useEffect, useState } from 'react';
import { SidebarNav, ToastStack, TopBar } from './components/NavigationChrome';
import { CollectionScreen } from './screens/CollectionScreen';
import { ComparisonScreen } from './screens/ComparisonScreen';
import { CustomizationScreen } from './screens/CustomizationScreen';
import { GalleryScreen } from './screens/GalleryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LiveStudioScreen } from './screens/LiveStudioScreen';
import { MonitorScreen } from './screens/MonitorScreen';
import { PhotoStudioScreen } from './screens/PhotoStudioScreen';
import { RecommendationScreen } from './screens/RecommendationScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { useStudioStore } from './stores/studioStore';

export function App() {
  const { screen, settings, loadCaptures } = useStudioStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    void loadCaptures();
  }, [loadCaptures]);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [settings.theme]);

  const renderScreen = () => {
    switch (screen) {
      case 'home':
        return <HomeScreen />;
      case 'live':
        return <LiveStudioScreen />;
      case 'photo':
        return <PhotoStudioScreen />;
      case 'collection':
        return <CollectionScreen />;
      case 'customize':
        return <CustomizationScreen />;
      case 'recommend':
        return <RecommendationScreen />;
      case 'compare':
        return <ComparisonScreen />;
      case 'gallery':
        return <GalleryScreen />;
      case 'monitor':
        return <MonitorScreen />;
      case 'settings':
        return <SettingsScreen />;
    }
  };

  return (
    <div className="flex min-h-screen">
      <SidebarNav mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMobile={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{renderScreen()}</main>
      </div>
      <ToastStack />
    </div>
  );
}

export default App;
