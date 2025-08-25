import React, { useState, useEffect } from 'react';
import { supabase, Book, Student, AdminTransaction } from '../lib/supabase';
import { Plus, Edit2, Trash2, Search, BookOpen, List, History, Users } from 'lucide-react';
import { Modal } from '../components/Modal';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Notification } from '../components/Notification';
import { RealtimeChannel } from '@supabase/supabase-js';

// Form data for adding/editing a book
interface BookFormData {
  title: string;
  author: string;
  publisher: string;
  isbn: string;
  category: string;
  year: string;
  quantity: string;
}

// Form data for adding a new student
interface StudentFormData {
  name: string;
  email: string;
  password: string;
  course: string;
  semester: string;
}

export const AdminDashboard: React.FC = () => {
  // --- STATE MANAGEMENT ---
  const [books, setBooks] = useState<Book[]>([]);
  const [filteredBooks, setFilteredBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [formData, setFormData] = useState<BookFormData>({
    title: '', author: '', publisher: '', isbn: '', category: '', year: '', quantity: ''
  });
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  const [activeTab, setActiveTab] = useState<'books' | 'transactions' | 'students'>('books');
  
  const [transactions, setTransactions] = useState<AdminTransaction[]>([]);
  const [filteredTransactions, setFilteredTransactions] = useState<AdminTransaction[]>([]);
  const [transactionSearchTerm, setTransactionSearchTerm] = useState('');

  const [students, setStudents] = useState<Student[]>([]);
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [studentFormData, setStudentFormData] = useState<StudentFormData>({
    name: '', email: '', password: '', course: '', semester: ''
  });

  // --- DATA FETCHING & REALTIME SUBSCRIPTION ---
  useEffect(() => {
    setLoading(true);
    Promise.all([fetchBooks(), fetchTransactions(), fetchStudents()]).finally(() => {
      setLoading(false);
    });

    const transactionChannel: RealtimeChannel = supabase.channel('transactions-channel').on('postgres_changes', { event: '*', schema: 'public', table: 'Transactions' }, () => { fetchTransactions(); fetchBooks(); }).subscribe();
    const studentChannel: RealtimeChannel = supabase.channel('students-channel').on('postgres_changes', { event: '*', schema: 'public', table: 'Students' }, () => fetchStudents()).subscribe();
    const bookChannel: RealtimeChannel = supabase.channel('books-channel').on('postgres_changes', { event: '*', schema: 'public', table: 'Books' }, () => fetchBooks()).subscribe();

    return () => {
      supabase.removeChannel(transactionChannel);
      supabase.removeChannel(studentChannel);
      supabase.removeChannel(bookChannel);
    };
  }, []);

  // --- FILTERING LOGIC ---
  useEffect(() => {
    const filtered = books.filter(book =>
      book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      book.author.toLowerCase().includes(searchTerm.toLowerCase()) ||
      book.isbn.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredBooks(filtered);
  }, [books, searchTerm]);
  
  useEffect(() => {
    const filtered = transactions.filter(t => 
      t.Books?.title.toLowerCase().includes(transactionSearchTerm.toLowerCase()) ||
      t.Students?.name.toLowerCase().includes(transactionSearchTerm.toLowerCase())
    );
    setFilteredTransactions(filtered);
  }, [transactions, transactionSearchTerm]);

  // --- ASYNC DATA FUNCTIONS ---
  const fetchBooks = async () => {
    try {
      const { data, error } = await supabase.from('Books').select('*').order('title');
      if (error) throw error;
      setBooks(data || []);
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to fetch books' });
    }
  };
  
  const fetchTransactions = async () => {
    try {
      const { data, error } = await supabase.from('Transactions').select(`*, Students ( name, email ), Books ( title )`).order('issue_date', { ascending: false });
      if (error) throw error;
      setTransactions(data || []);
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to fetch transactions' });
    }
  };

  const fetchStudents = async () => {
    try {
      const { data, error } = await supabase.from('Students').select('*').order('name');
      if (error) throw error;
      setStudents(data || []);
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to fetch students' });
    }
  };

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('Books').insert({
          title: formData.title, author: formData.author, publisher: formData.publisher || null,
          isbn: formData.isbn, category: formData.category || null,
          year: formData.year ? parseInt(formData.year) : null,
          quantity: parseInt(formData.quantity)
        });
      if (error) throw error;
      setNotification({ type: 'success', message: 'Book added successfully' });
      setShowAddModal(false);
      resetForm();
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to add book' });
    }
  };

  const handleEditBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBook) return;
    try {
      const { error } = await supabase.from('Books').update({
          title: formData.title, author: formData.author, publisher: formData.publisher || null,
          isbn: formData.isbn, category: formData.category || null,
          year: formData.year ? parseInt(formData.year) : null,
          quantity: parseInt(formData.quantity)
        }).eq('book_id', selectedBook.book_id);
      if (error) throw error;
      setNotification({ type: 'success', message: 'Book updated successfully' });
      setShowEditModal(false);
      resetForm();
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to update book' });
    }
  };

  const handleDeleteBook = async (bookId: number) => {
    if (!confirm('Are you sure you want to delete this book?')) return;
    try {
      const { error } = await supabase.from('Books').delete().eq('book_id', bookId);
      if (error) throw error;
      setNotification({ type: 'success', message: 'Book deleted successfully' });
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to delete book' });
    }
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('Students').insert({
        name: studentFormData.name,
        email: studentFormData.email,
        password: studentFormData.password,
        course: studentFormData.course,
        semester: parseInt(studentFormData.semester)
      });
      if (error) throw error;
      setNotification({ type: 'success', message: 'Student added successfully' });
      setShowAddStudentModal(false);
      setStudentFormData({ name: '', email: '', password: '', course: '', semester: '' });
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to add student. The email may already be in use.' });
    }
  };

  const handleDeleteStudent = async (studentId: number) => {
    if (!confirm('Are you sure you want to delete this student? All their transaction records will also be deleted.')) return;
    try {
      const { error } = await supabase.from('Students').delete().eq('student_id', studentId);
      if (error) throw error;
      setNotification({ type: 'success', message: 'Student deleted successfully' });
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to delete student' });
    }
  };

  // --- HELPER FUNCTIONS ---
  const openEditModal = (book: Book) => {
    setSelectedBook(book);
    setFormData({
      title: book.title, author: book.author, publisher: book.publisher || '',
      isbn: book.isbn, category: book.category || '',
      year: book.year?.toString() || '', quantity: book.quantity.toString()
    });
    setShowEditModal(true);
  };

  const resetForm = () => {
    setFormData({
      title: '', author: '', publisher: '', isbn: '',
      category: '', year: '', quantity: ''
    });
    setSelectedBook(null);
  };

  const getTransactionStatus = (transaction: AdminTransaction) => {
    if (transaction.return_date) {
      return { text: 'Returned', color: 'bg-gray-100 text-gray-800' };
    }
    const dueDate = new Date(transaction.due_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (dueDate < today) {
      return { text: 'Overdue', color: 'bg-red-100 text-red-800' };
    }
    return { text: 'Borrowed', color: 'bg-yellow-100 text-yellow-800' };
  };
  
  // --- REUSABLE FORM COMPONENTS ---
  const BookForm = ({ onSubmit, title }: { onSubmit: (e: React.FormEvent) => void, title: string }) => (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Title*</label>
          <input type="text" required value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"/>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Author*</label>
          <input type="text" required value={formData.author} onChange={(e) => setFormData({ ...formData, author: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"/>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Publisher</label>
          <input type="text" value={formData.publisher} onChange={(e) => setFormData({ ...formData, publisher: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"/>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">ISBN*</label>
          <input type="text" required value={formData.isbn} onChange={(e) => setFormData({ ...formData, isbn: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"/>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
          <input type="text" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"/>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
          <input type="number" min="1900" max="2030" value={formData.year} onChange={(e) => setFormData({ ...formData, year: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"/>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Quantity*</label>
          <input type="number" min="0" required value={formData.quantity} onChange={(e) => setFormData({ ...formData, quantity: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"/>
        </div>
      </div>
      <div className="flex justify-end space-x-3 pt-4">
        <button type="button" onClick={() => { setShowAddModal(false); setShowEditModal(false); resetForm(); }} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
          Cancel
        </button>
        <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
          {title}
        </button>
      </div>
    </form>
  );

  const StudentForm = ({ onSubmit }: { onSubmit: (e: React.FormEvent) => void }) => (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Full Name*</label>
          <input type="text" required value={studentFormData.name} onChange={(e) => setStudentFormData({ ...studentFormData, name: e.target.value })} className="w-full px-3 py-2 border rounded-md"/>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email Address*</label>
          <input type="email" required value={studentFormData.email} onChange={(e) => setStudentFormData({ ...studentFormData, email: e.target.value })} className="w-full px-3 py-2 border rounded-md"/>
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Password*</label>
        <input type="password" required value={studentFormData.password} onChange={(e) => setStudentFormData({ ...studentFormData, password: e.target.value })} className="w-full px-3 py-2 border rounded-md"/>
        <p className="text-xs text-gray-500 mt-1">Note: This is a temporary password for the student to log in.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Course*</label>
          <input type="text" required value={studentFormData.course} onChange={(e) => setStudentFormData({ ...studentFormData, course: e.target.value })} className="w-full px-3 py-2 border rounded-md"/>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Semester*</label>
          <input type="number" min="1" required value={studentFormData.semester} onChange={(e) => setStudentFormData({ ...studentFormData, semester: e.target.value })} className="w-full px-3 py-2 border rounded-md"/>
        </div>
      </div>
      <div className="flex justify-end space-x-3 pt-4">
        <button type="button" onClick={() => setShowAddStudentModal(false)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border rounded-md hover:bg-gray-50">Cancel</button>
        <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700">Add Student</button>
      </div>
    </form>
  );
  
  // --- LOADING STATE ---
  if (loading) {
    return ( <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div> );
  }

  // --- RENDER ---
  return (
    <div className="space-y-6">
      {notification && (
        <Notification type={notification.type} message={notification.message} onClose={() => setNotification(null)} />
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <p className="text-gray-600">Manage library inventory, transactions, and users</p>
        </div>
        {activeTab === 'books' && (
          <button onClick={() => setShowAddModal(true)} className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">
            <Plus className="w-4 h-4" /><span>Add New Book</span>
          </button>
        )}
        {activeTab === 'students' && (
          <button onClick={() => setShowAddStudentModal(true)} className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">
            <Plus className="w-4 h-4" /><span>Add New Student</span>
          </button>
        )}
      </div>

      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-6" aria-label="Tabs">
          <button onClick={() => setActiveTab('books')} className={`flex items-center space-x-2 whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm ${activeTab === 'books' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}>
            <List className="w-5 h-5" /><span>Manage Books</span>
          </button>
          <button onClick={() => setActiveTab('transactions')} className={`flex items-center space-x-2 whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm ${activeTab === 'transactions' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}>
            <History className="w-5 h-5" /><span>Transaction History</span>
          </button>
          <button onClick={() => setActiveTab('students')} className={`flex items-center space-x-2 whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm ${activeTab === 'students' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}>
            <Users className="w-5 h-5" /><span>Manage Students</span>
          </button>
        </nav>
      </div>

      {activeTab === 'books' && (
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input type="text" placeholder="Search books by title, author, or ISBN..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"/>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Book</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Author</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Quantity</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredBooks.map((book) => (
                  <tr key={book.book_id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">{book.title}</div>
                      <div className="text-sm text-gray-500">{book.isbn}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">{book.author}</td>
                    <td className="px-6 py-4"><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${book.quantity > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{book.quantity} available</span></td>
                    <td className="px-6 py-4 text-right text-sm font-medium">
                      <div className="flex items-center justify-end space-x-2">
                        <button onClick={() => openEditModal(book)} className="text-indigo-600 hover:text-indigo-900 p-1 rounded hover:bg-indigo-50"><Edit2 className="w-4 h-4" /></button>
                        <button onClick={() => handleDeleteBook(book.book_id)} className="text-red-600 hover:text-red-900 p-1 rounded hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'transactions' && (
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input type="text" placeholder="Search by book title or student name..." value={transactionSearchTerm} onChange={(e) => setTransactionSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md"/>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Book / Student</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Dates</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredTransactions.map((t) => (
                  <tr key={t.transaction_id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">{t.Books?.title || 'N/A'}</div>
                      <div className="text-sm text-gray-500">by {t.Students?.name || 'N/A'}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      <div>Issued: {new Date(t.issue_date).toLocaleDateString()}</div>
                      <div>Due: {new Date(t.due_date).toLocaleDateString()}</div>
                    </td>
                    <td className="px-6 py-4">
                      {(() => {
                        const status = getTransactionStatus(t);
                        return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>{status.text}</span>
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'students' && (
        <div className="bg-white rounded-lg shadow">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student Info</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Course</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {students.map((student) => (
                  <tr key={student.student_id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">{student.name}</div>
                      <div className="text-sm text-gray-500">{student.email}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-700">{student.course} (Sem: {student.semester})</td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => handleDeleteStudent(student.student_id)} className="text-red-600 hover:text-red-900 p-1 rounded hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add New Book" size="lg">
        <BookForm onSubmit={handleAddBook} title="Add Book" />
      </Modal>
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Edit Book" size="lg">
        <BookForm onSubmit={handleEditBook} title="Update Book" />
      </Modal>
      <Modal isOpen={showAddStudentModal} onClose={() => setShowAddStudentModal(false)} title="Add New Student">
        <StudentForm onSubmit={handleAddStudent} />
      </Modal>
    </div>
  );
};