import LogoutButton from "./LogoutButton";

export default function DashboardPage() {
  return (
    <main className="flex min-h-screen flex-col gap-6 p-8">
      <div>
        <h1 className="text-2xl font-semibold">StockFlow ERP Dashboard</h1>

        <p>Authenticated access successful.</p>
      </div>

      <LogoutButton />
    </main>
  );
}
