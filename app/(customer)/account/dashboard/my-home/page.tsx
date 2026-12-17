import { CustomerMyHomeView } from "@/components/account/customer-my-home-view";

export default async function CustomerMyHomePage({ searchParams }: PageProps<"/account/dashboard/my-home">) {
  const { reminder, source } = await searchParams;
  const link = typeof reminder === "string" && /^[a-f\d]{24}$/i.test(reminder) && (source === "pro" || source === "customer")
    ? { id: reminder, source } as const : undefined;
  return <CustomerMyHomeView key={link ? `${link.source}:${link.id}` : "home"} reminderLink={link} />;
}
