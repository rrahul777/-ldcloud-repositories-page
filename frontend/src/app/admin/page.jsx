import RepositoriesPage from '@/views/RepositoriesPage';

export const metadata = {
  title: 'Admin — LD Cloud Repositories Catalog',
  description: 'Administrator console for LD Cloud public Linux package repositories.',
};

export default function AdminPage() {
  return <RepositoriesPage adminMode />;
}
