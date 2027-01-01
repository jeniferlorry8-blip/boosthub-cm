import AdminLoginForm from '@/components/AdminLoginForm';

export const dynamic = 'force-dynamic';

export default function AdminLoginPage() {
  return (
    <section className="section">
      <div className="container">
        <AdminLoginForm />
      </div>
    </section>
  );
}
