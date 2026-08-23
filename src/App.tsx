import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import EquipmentPage from './pages/EquipmentPage'
import Placeholder from './pages/Placeholder'
import QuotesPage from './pages/QuotesPage'
import MaterialsPage from './pages/MaterialsPage'
import ToolsPage from './pages/ToolsPage'
import LaborPage from './pages/LaborPage'
import SuppliersPage from './pages/SuppliersPage'
import CategoriesPage from './pages/CategoriesPage'
import ClientsPage from './pages/ClientsPage'
import NewQuotePage from './pages/NewQuotePage'
import TariffsPage from './pages/TariffsPage'
import SettingsPage from './pages/SettingsPage'
import AuthGate from './components/AuthGate'
import ProposalPage from './pages/ProposalPage'

export default function App() {
  return <AuthGate><Routes>
    <Route element={<Layout/>}>
      <Route path="/" element={<Dashboard/>}/>
      <Route path="/cotizaciones" element={<QuotesPage/>}/>
      <Route path="/cotizaciones/nueva" element={<NewQuotePage/>}/>
      <Route path="/cotizaciones/:id/propuesta" element={<ProposalPage/>}/>
      <Route path="/clientes" element={<ClientsPage/>}/>
      <Route path="/equipos" element={<EquipmentPage/>}/>
      <Route path="/materiales" element={<MaterialsPage/>}/>
      <Route path="/herramientas" element={<ToolsPage/>}/>
      <Route path="/mano-obra" element={<LaborPage/>}/>
      <Route path="/proveedores" element={<SuppliersPage/>}/>
      <Route path="/categorias" element={<CategoriesPage/>}/>
      <Route path="/tarifarios" element={<TariffsPage/>}/>
      <Route path="/configuracion" element={<SettingsPage/>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Route>
  </Routes></AuthGate>
}
