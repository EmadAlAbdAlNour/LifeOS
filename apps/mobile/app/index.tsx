import { StyleSheet, Text, View } from 'react-native';
import { CONTRACTS_SCAFFOLD } from '@lifeos/contracts';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Life OS Mobile</Text>
      <Text style={styles.subtitle}>Scaffold Placeholder</Text>
      {CONTRACTS_SCAFFOLD ? (
        <Text style={styles.badge}>Workspace packages connected</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 12,
  },
  badge: {
    fontSize: 12,
    color: '#0066cc',
    backgroundColor: '#e6f0fa',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
});
