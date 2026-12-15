import { CustomerOrderDetailView } from "@/components/account/customer-order-detail-view";

/** One finished job: the order detail page, opened from (and going back to) Service history. */
export default async function CustomerServiceHistoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CustomerOrderDetailView orderId={id} embedded from="history" />;
}
