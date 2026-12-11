import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { Dashboard } from './pages/Dashboard';
import { MenuScanner } from './pages/MenuScanner';
import { FoodAnalyzer } from './pages/FoodAnalyzer';
import { ManualAnalyzer } from './pages/ManualAnalyzer';
import { AnalysisResults } from './pages/AnalysisResults';
import { MealComparison } from './pages/MealComparison';
import { MealBuilder } from './pages/MealBuilder';
import { Favorites } from './pages/Favorites';
import { History } from './pages/History';
import { Settings } from './pages/Settings';
import { Assistant } from './pages/Assistant';
import { Ingredients } from './pages/Ingredients';
import { Menus } from './pages/Menus';
import { Questions } from './pages/Questions';

export function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/scan" element={<MenuScanner />} />
        <Route path="/photo" element={<FoodAnalyzer />} />
        <Route path="/manual" element={<ManualAnalyzer />} />
        <Route path="/results" element={<AnalysisResults />} />
        <Route path="/compare" element={<MealComparison />} />
        <Route path="/meal" element={<MealBuilder />} />
        <Route path="/library" element={<Favorites />} />
        <Route path="/menus" element={<Menus />} />
        <Route path="/questions" element={<Questions />} />
        <Route path="/history" element={<History />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/assistant" element={<Assistant />} />
        <Route path="/ingredients" element={<Ingredients />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
