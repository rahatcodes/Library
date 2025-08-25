import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { BookOpen, Mail, Lock, User, GraduationCap, AlertCircle } from 'lucide-react';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Notification } from '../components/Notification';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isSupabaseConfigured()) {
      setNotification({ 
        type: 'error', 
        message: 'Please connect to Supabase first using the "Connect to Supabase" button in the top right corner.' 
      });
      return;
    }

    setLoading(true);

    try {
      // Check admin login
      const { data: adminData, error: adminError } = await supabase
        .from('Admins')
        .select('*')
        .eq('email', email)
        .eq('password', password)
        .single();

      if (adminData && !adminError) {
        login({
          id: adminData.admin_id,
          name: adminData.name,
          email: adminData.email,
          role: 'admin'
        });
        navigate('/admin');
        return;
      }

      // Check student login
      const { data: studentData, error: studentError } = await supabase
        .from('Students')
        .select('*')
        .eq('email', email)
        .eq('password', password)
        .single();

      if (studentData && !studentError) {
        login({
          id: studentData.student_id,
          name: studentData.name,
          email: studentData.email,
          role: 'student',
          course: studentData.course,
          semester: studentData.semester
        });
        navigate('/student');
        return;
      }

      setNotification({ type: 'error', message: 'Invalid email or password' });
    } catch (error) {
      console.error('Login error:', error);
      setNotification({ type: 'error', message: 'Login failed. Please check your connection and try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      {notification && (
        <Notification
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}
      
      <div className="max-w-md w-full space-y-8">
        {!isSupabaseConfigured() && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
            <div className="flex items-start">
              <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
              <div>
                <h3 className="text-sm font-medium text-yellow-800">Supabase Connection Required</h3>
                <p className="text-sm text-yellow-700 mt-1">
                  Please connect to Supabase using the "Connect to Supabase" button in the top right corner to enable login functionality.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="text-center">
          <div className="flex justify-center">
            <div className="bg-blue-600 p-3 rounded-full">
              <BookOpen className="w-8 h-8 text-white" />
            </div>
          </div>
          <h2 className="mt-6 text-3xl font-bold text-gray-900">
            ULAB Library
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Sign in to access the management system
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-md p-8">
          <form className="space-y-6" onSubmit={handleLogin}>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  placeholder="Enter your email"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                  placeholder="Enter your password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !isSupabaseConfigured()}
              className="w-full flex justify-center items-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? <LoadingSpinner size="sm" /> : 'Sign In'}
            </button>
          </form>

          {isSupabaseConfigured() && (
            <div className="mt-6 pt-6 border-t border-gray-200">
              <div className="text-sm text-gray-600">
                <p className="mb-2 font-medium">Demo Accounts:</p>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2 text-xs">
                    <User className="w-4 h-4 text-gray-400" />
                    <span><strong>Admin:</strong> admin@library.com / admin123</span>
                  </div>
                  <div className="flex items-center space-x-2 text-xs">
                    <GraduationCap className="w-4 h-4 text-gray-400" />
                    <span><strong>Student:</strong> student@library.com / student123</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};