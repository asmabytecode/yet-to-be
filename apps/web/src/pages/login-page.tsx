import { useTranslation } from 'react-i18next';
import { AuthShell } from '../features/auth/auth-shell';
import { LoginForm } from '../features/auth/login-form';

export function LoginPage() {
  const { t } = useTranslation();
  return (
    <AuthShell mascot="nonchalant" title={t('auth.loginHeading')} tag={t('auth.loginTag')}>
      <LoginForm />
    </AuthShell>
  );
}
