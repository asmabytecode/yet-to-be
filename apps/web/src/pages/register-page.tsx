import { useTranslation } from 'react-i18next';
import { AuthShell } from '../features/auth/auth-shell';
import { RegisterForm } from '../features/auth/register-form';

export function RegisterPage() {
  const { t } = useTranslation();
  return (
    <AuthShell mascot="cheeky" title={t('auth.registerHeading')} tag={t('auth.registerTag')}>
      <RegisterForm />
    </AuthShell>
  );
}
