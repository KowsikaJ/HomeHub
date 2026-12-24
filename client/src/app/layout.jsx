import '../styles/globals.css';
import Navbar from '../components/common/Navbar';
import { ToastProvider } from '../components/ToastProvider';
import { AuthProvider } from '../context/AuthContext';

export const metadata = {
  title: 'Hometown Hub',
  description: 'Connect with local communities, events, and neighborhood businesses.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">
        <AuthProvider>
          <ToastProvider>
            <Navbar />
            <main>{children}</main>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}