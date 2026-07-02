import { AuthForm } from '../../../components/auth/AuthForm';

export default function SignInPage() {
  return (
    <section className="intro narrow">
      <h1>Sign in</h1>
      <AuthForm mode="sign-in" />
    </section>
  );
}
