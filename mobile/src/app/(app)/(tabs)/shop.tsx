import { TabScreen } from '@/components/layout/TabScreen';
import { EmptyState } from '@/components/ui/EmptyState';

export default function ShopScreen() {
  return (
    <TabScreen title="Shop">
      <EmptyState
        icon="shop"
        title="Shop is coming soon"
        message="Browse stores and order products in a later release."
      />
    </TabScreen>
  );
}
