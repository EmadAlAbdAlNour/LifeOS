import { CONTRACTS_SCAFFOLD } from '@lifeos/contracts';

export default function HomePage() {
  return (
    <main style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
      <h1>Life OS</h1>
      <p style={{ marginTop: '0.75rem', color: '#666' }}>
        Web Dashboard — Phase 1 Scaffold Placeholder
      </p>
      {CONTRACTS_SCAFFOLD ? (
        <p style={{ marginTop: '1rem', fontSize: '0.875rem', color: '#0066cc' }}>
          Workspace packages connected
        </p>
      ) : null}
    </main>
  );
}
