import { createClient } from '@supabase/supabase-js';

// Use placeholder values if environment variables are not set
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Student {
  student_id: number;
  name: string;
  course: string;
  semester: number;
  email: string;
  password: string;
  created_at: string;
}

export interface Admin {
  admin_id: number;
  name: string;
  email: string;
  password: string;
  created_at: string;
}

export interface Book {
  book_id: number;
  title: string;
  author: string;
  publisher?: string;
  isbn: string;
  category?: string;
  year?: number;
  quantity: number;
  created_at: string;
}

export interface Transaction {
  transaction_id: number;
  book_id: number;
  student_id: number;
  issue_date: string;
  due_date: string;
  return_date?: string;
  created_at: string;
  book_title?: string;
  book_author?: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'student';
  course?: string;
  semester?: number;
}

// Check if Supabase is properly configured
export const isSupabaseConfigured = () => {
  return supabaseUrl !== 'https://placeholder.supabase.co' && 
         supabaseAnonKey !== 'placeholder-key' &&
         supabaseUrl.includes('supabase.co');
};

export interface AdminTransaction extends Transaction {
  Students: Student | null; // The nested Student object from the JOIN
  Books: Book | null;      // The nested Book object from the JOIN
}