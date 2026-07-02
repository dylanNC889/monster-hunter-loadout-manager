import { AuthForm } from '../../../components/auth/AuthForm';

export default function SignUpPage() {
  return (
    <section className="intro narrow">
      <h1>Create an account</h1>
      <AuthForm mode="sign-up" />
    </section>
  );
}
