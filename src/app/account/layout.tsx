import { AccountProvider } from '@/components/account/account-provider';

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <AccountProvider>{children}</AccountProvider>;
}
