import { Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import DashboardLayout from './components/DashboardLayout.jsx';
import Home from './pages/Home.jsx';
import Jobs from './pages/Jobs.jsx';
import JobDetails from './pages/JobDetails.jsx';
import Apply from './pages/Apply.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Notifications from './pages/Notifications.jsx';
import Overview from './pages/employer/Overview.jsx';
import Company from './pages/employer/Company.jsx';
import MyJobs from './pages/employer/MyJobs.jsx';
import JobForm from './pages/employer/JobForm.jsx';
import Applications from './pages/employer/Applications.jsx';
import ApplicationDetail from './pages/employer/ApplicationDetail.jsx';
import CandidateOverview from './pages/candidate/Overview.jsx';
import Profile from './pages/candidate/Profile.jsx';
import MyApplications from './pages/candidate/MyApplications.jsx';
import { Empty } from './components/ui.jsx';

const EMPLOYER_LINKS = [['/employer', 'Overview'], ['/employer/jobs/new', 'Create job'], ['/employer/jobs', 'Posted jobs'],
  ['/employer/applications', 'Applications'], ['/employer/company', 'Company profile']];
const CANDIDATE_LINKS = [['/candidate', 'Overview'], ['/candidate/profile', 'Profile and resume'], ['/candidate/applications', 'Applied jobs']];

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="jobs" element={<Jobs />} />
        <Route path="jobs/:id" element={<JobDetails />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />

        <Route element={<ProtectedRoute />}>
          <Route path="notifications" element={<Notifications />} />
        </Route>

        <Route element={<ProtectedRoute role="candidate" />}>
          <Route path="jobs/:id/apply" element={<Apply />} />
          <Route path="candidate" element={<DashboardLayout links={CANDIDATE_LINKS} />}>
            <Route index element={<CandidateOverview />} />
            <Route path="profile" element={<Profile />} />
            <Route path="applications" element={<MyApplications />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute role="employer" />}>
          <Route path="employer" element={<DashboardLayout links={EMPLOYER_LINKS} />}>
            <Route index element={<Overview />} />
            <Route path="jobs" element={<MyJobs />} />
            <Route path="jobs/new" element={<JobForm key="new" />} />
            <Route path="jobs/:id/edit" element={<JobForm key="edit" />} />
            <Route path="applications" element={<Applications />} />
            <Route path="applications/:id" element={<ApplicationDetail />} />
            <Route path="company" element={<Company />} />
          </Route>
        </Route>

        <Route path="*" element={<div className="wrap page"><Empty title="Page not found"><Link className="btn" to="/">Go home</Link></Empty></div>} />
      </Route>
    </Routes>
  );
}
