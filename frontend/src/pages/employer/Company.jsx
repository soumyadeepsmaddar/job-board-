import { useState } from 'react';
import api, { errorMessage } from '../../lib/api.js';
import useFetch from '../../lib/useFetch.js';
import Logo from '../../components/Logo.jsx';
import { Alert, ErrorState, Field, Loading } from '../../components/ui.jsx';

export default function Company() {
  const { data, error, loading, reload } = useFetch('/employer/company');
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return <CompanyForm company={data.company} />;
}

function CompanyForm({ company }) {
  const [saved, setSaved] = useState(company);
  const [message, setMessage] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const body = new FormData(e.target);
    if (!body.get('logo')?.size) body.delete('logo');
    setBusy(true);
    setMessage({});
    try {
      const { data } = await api.put('/employer/company', body);
      setSaved(data.company);
      setMessage({ type: 'success', text: 'Company profile saved.' });
    } catch (err) {
      setMessage({ type: 'error', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Company profile</h1>
      <form className="panel" onSubmit={submit}>
        <div className="logo-row">
          <Logo name={saved.name} path={saved.logo_path} />
          <Field label="Company logo" name="logo" type="file" accept=".png,.jpg,.jpeg,.webp" hint="PNG, JPG or WEBP, up to 2 MB." />
        </div>
        <Field label="Company name" name="name" defaultValue={company.name} required maxLength="150" />
        <div className="pair">
          <Field label="Industry" name="industry" defaultValue={company.industry || ''} maxLength="100" />
          <Field label="Location" name="location" defaultValue={company.location || ''} maxLength="100" />
        </div>
        <Field label="Website" name="website" type="url" defaultValue={company.website || ''} placeholder="https://" />
        <Field label="About the company" name="description" as="textarea" rows="6" defaultValue={company.description || ''} maxLength="5000" />
        <Alert type={message.type}>{message.text}</Alert>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
    </>
  );
}
