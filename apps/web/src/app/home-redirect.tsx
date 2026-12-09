import { Navigate } from 'react-router-dom';
import { useSession } from '../features/auth/use-session';
import { onboardingSeen } from '../features/onboarding/seen';

export function HomeRedirect() {
  const { data: user, isPending } = useSession();
  if (isPending) return null;
  return <Navigate to={!user && !onboardingSeen() ? '/onboarding' : '/ideas'} replace />;
}
