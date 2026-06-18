import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { Dashboard } from '@/pages/Dashboard';
import { Equipment } from '@/pages/Equipment';
import { Schedule } from '@/pages/Schedule';
import { NewRental } from '@/pages/NewRental';
import { RentalList } from '@/pages/RentalList';
import { Bills } from '@/pages/Bills';
import { ReturnCheck } from '@/pages/ReturnCheck';
import { Reconciliation } from '@/pages/Reconciliation';

export default function App() {
  return (
    <Router>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/equipment" element={<Equipment />} />
          <Route path="/schedule" element={<Schedule />} />
          <Route path="/rental/new" element={<NewRental />} />
          <Route path="/rental/list" element={<RentalList />} />
          <Route path="/bills" element={<Bills />} />
          <Route path="/return" element={<ReturnCheck />} />
          <Route path="/reconciliation" element={<Reconciliation />} />
        </Route>
      </Routes>
    </Router>
  );
}
