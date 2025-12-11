import Link from 'next/link';
import Button from '@/components/Button';
import Card from '@/components/Card';
import Container from '@/components/Container';

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      {/* Hero Section */}
      <section className="pt-20 pb-16">
        <Container>
          <div className="text-center">
            <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
              Unified Health Data from
              <span className="text-blue-600"> All Your Devices</span>
            </h1>
            <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
              Collect, aggregate, and visualize wearable health data from Fitbit, Apple Health,
              Oura, WHOOP, Garmin, and more—all in one place.
            </p>
            <div className="flex gap-4 justify-center">
              <Link href="/auth/register">
                <Button size="lg">Get Started Free</Button>
              </Link>
              <Link href="/devices">
                <Button variant="outline" size="lg">
                  View Supported Devices
                </Button>
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* Supported Devices Section */}
      <section className="py-16 bg-white">
        <Container>
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-4">
            Supports 11+ Wearable Devices
          </h2>
          <p className="text-center text-gray-600 mb-12">
            Connect your devices via OAuth or upload your health data exports
          </p>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6 mb-8">
            {[
              { name: 'Fitbit', type: 'OAuth' },
              { name: 'Apple Health', type: 'Upload' },
              { name: 'Oura Ring', type: 'OAuth' },
              { name: 'WHOOP', type: 'OAuth' },
              { name: 'Garmin', type: 'Upload' },
              { name: 'Google Fit', type: 'OAuth' },
              { name: 'Samsung Health', type: 'Upload' },
              { name: 'Health Connect', type: 'Upload' },
              { name: 'Xiaomi', type: 'Upload' },
              { name: 'Polar', type: 'Upload' },
              { name: 'Suunto', type: 'Upload' },
              { name: 'More...', type: '' },
            ].map((device) => (
              <Card key={device.name} hover className="p-4 text-center">
                <div className="w-12 h-12 mx-auto mb-2 bg-blue-100 rounded-full flex items-center justify-center">
                  <span className="text-2xl">⌚</span>
                </div>
                <h3 className="font-semibold text-sm text-gray-900">{device.name}</h3>
                {device.type && (
                  <p className="text-xs text-gray-500 mt-1">{device.type}</p>
                )}
              </Card>
            ))}
          </div>
        </Container>
      </section>

      {/* How It Works Section */}
      <section className="py-16">
        <Container>
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">
            How It Works
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <Card className="text-center p-8">
              <div className="w-16 h-16 mx-auto mb-4 bg-blue-600 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                1
              </div>
              <h3 className="text-xl font-semibold mb-3">Connect or Upload</h3>
              <p className="text-gray-600">
                Connect devices via OAuth (Fitbit, Oura, WHOOP, Google Fit) or upload
                data exports from your health apps.
              </p>
            </Card>

            <Card className="text-center p-8">
              <div className="w-16 h-16 mx-auto mb-4 bg-blue-600 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                2
              </div>
              <h3 className="text-xl font-semibold mb-3">Automatic Processing</h3>
              <p className="text-gray-600">
                We parse and normalize your health data from all sources into a unified
                format for easy analysis.
              </p>
            </Card>

            <Card className="text-center p-8">
              <div className="w-16 h-16 mx-auto mb-4 bg-blue-600 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                3
              </div>
              <h3 className="text-xl font-semibold mb-3">View & Export</h3>
              <p className="text-gray-600">
                Visualize your health metrics in a unified dashboard and export data
                for research or personal tracking.
              </p>
            </Card>
          </div>
        </Container>
      </section>

      {/* Health Metrics Section */}
      <section className="py-16 bg-white">
        <Container>
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">
            Comprehensive Health Metrics
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: '❤️', title: 'Heart Rate', desc: 'Continuous HR tracking' },
              { icon: '📊', title: 'HRV', desc: 'Heart rate variability' },
              { icon: '😴', title: 'Sleep', desc: 'Stages, duration, quality' },
              { icon: '👟', title: 'Activity', desc: 'Steps, workouts, calories' },
            ].map((metric) => (
              <div key={metric.title} className="text-center">
                <div className="text-4xl mb-3">{metric.icon}</div>
                <h3 className="font-semibold text-lg mb-1">{metric.title}</h3>
                <p className="text-gray-600 text-sm">{metric.desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Trust & Privacy Section */}
      <section className="py-16">
        <Container>
          <div className="bg-blue-50 rounded-2xl p-12 text-center">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Your Data, Your Control
            </h2>
            <p className="text-gray-600 mb-8 max-w-2xl mx-auto">
              We take privacy seriously. All data is encrypted at rest and in transit.
              OAuth tokens are securely stored, and you can delete your data anytime.
            </p>
            <div className="flex flex-wrap justify-center gap-6 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-green-600 text-xl">🔒</span>
                <span>AES-256 Encryption</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-green-600 text-xl">✓</span>
                <span>GDPR Compliant</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-green-600 text-xl">🛡️</span>
                <span>Secure OAuth</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-green-600 text-xl">📥</span>
                <span>Data Export Anytime</span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-blue-600 to-blue-700 text-white">
        <Container>
          <div className="text-center">
            <h2 className="text-4xl font-bold mb-4">Ready to Get Started?</h2>
            <p className="text-xl mb-8 opacity-90">
              Start collecting and analyzing your health data today.
            </p>
            <Link href="/auth/register">
              <Button size="lg" className="bg-white text-blue-600 hover:bg-gray-100">
                Create Free Account
              </Button>
            </Link>
          </div>
        </Container>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-12">
        <Container>
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <h3 className="text-white font-semibold mb-4">Wearable Data Platform</h3>
              <p className="text-sm">
                Unified health data collection from all your wearable devices.
              </p>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Product</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/devices" className="hover:text-white">
                    Supported Devices
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard" className="hover:text-white">
                    Dashboard
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Company</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="#" className="hover:text-white">
                    About
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-white">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-white">
                    Terms of Service
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Support</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="#" className="hover:text-white">
                    Documentation
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-white">
                    Contact
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-800 mt-8 pt-8 text-center text-sm">
            <p>&copy; 2025 Wearable Data Platform. All rights reserved.</p>
          </div>
        </Container>
      </footer>
    </main>
  );
}
