import React, { useState, useEffect } from 'react';
import { supabase, Book, Transaction } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { BookOpen, Calendar, User, Search, ArrowLeft } from 'lucide-react';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Notification } from '../components/Notification';

export const StudentDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'available' | 'borrowed'>('available');
  const [availableBooks, setAvailableBooks] = useState<Book[]>([]);
  const [borrowedBooks, setBorrowedBooks] = useState<Transaction[]>([]);
  const [filteredBooks, setFilteredBooks] = useState<Book[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [borrowLoading, setBorrowLoading] = useState<number | null>(null);
  const [returnLoading, setReturnLoading] = useState<number | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  
  const { user } = useAuth();

  useEffect(() => {
    fetchAvailableBooks();
    fetchBorrowedBooks();
  }, []);

  useEffect(() => {
    const filtered = availableBooks.filter(book =>
      book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      book.author.toLowerCase().includes(searchTerm.toLowerCase()) ||
      book.category?.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredBooks(filtered);
  }, [availableBooks, searchTerm]);

  const fetchAvailableBooks = async () => {
    try {
      const { data, error } = await supabase
        .from('Books')
        .select('*')
        .gt('quantity', 0)
        .order('title');

      if (error) throw error;
      setAvailableBooks(data || []);
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to fetch available books' });
    } finally {
      setLoading(false);
    }
  };

  const fetchBorrowedBooks = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('Transactions')
        .select(`
          *,
          Books (
            title,
            author,
            category
          )
        `)
        .eq('student_id', user.id)
        .is('return_date', null)
        .order('issue_date', { ascending: false });

      if (error) throw error;
      
      const formattedData = data?.map(transaction => ({
        ...transaction,
        book_title: transaction.Books?.title,
        book_author: transaction.Books?.author,
        book_category: transaction.Books?.category
      })) || [];
      
      setBorrowedBooks(formattedData);
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to fetch borrowed books' });
    }
  };

  const handleBorrowBook = async (bookId: number) => {
    if (!user) return;

    setBorrowLoading(bookId);
    
    try {
      // Calculate due date (14 days from now)
      const issueDate = new Date().toISOString().split('T')[0];
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 14);
      const dueDateStr = dueDate.toISOString().split('T')[0];

      // Insert transaction
      const { error: transactionError } = await supabase
        .from('Transactions')
        .insert({
          book_id: bookId,
          student_id: user.id,
          issue_date: issueDate,
          due_date: dueDateStr
        });

      if (transactionError) throw transactionError;

      // Update book quantity
      const { error: updateError } = await supabase.rpc('decrement_book_quantity', {
        book_id: bookId
      });

      if (updateError) {
        // Try manual update if RPC fails
        const book = availableBooks.find(b => b.book_id === bookId);
        if (book) {
          const { error } = await supabase
            .from('Books')
            .update({ quantity: book.quantity - 1 })
            .eq('book_id', bookId);
          
          if (error) throw error;
        }
      }

      setNotification({ type: 'success', message: 'Book borrowed successfully' });
      fetchAvailableBooks();
      fetchBorrowedBooks();
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to borrow book' });
    } finally {
      setBorrowLoading(null);
    }
  };

  const handleReturnBook = async (transactionId: number, bookId: number) => {
    setReturnLoading(transactionId);
    
    try {
      // Update transaction with return date
      const returnDate = new Date().toISOString().split('T')[0];
      const { error: transactionError } = await supabase
        .from('Transactions')
        .update({ return_date: returnDate })
        .eq('transaction_id', transactionId);

      if (transactionError) throw transactionError;

      // Update book quantity
      const { error: updateError } = await supabase.rpc('increment_book_quantity', {
        book_id: bookId
      });

      if (updateError) {
        // Try manual update if RPC fails
        const { data: bookData } = await supabase
          .from('Books')
          .select('quantity')
          .eq('book_id', bookId)
          .single();

        if (bookData) {
          const { error } = await supabase
            .from('Books')
            .update({ quantity: bookData.quantity + 1 })
            .eq('book_id', bookId);
          
          if (error) throw error;
        }
      }

      setNotification({ type: 'success', message: 'Book returned successfully' });
      fetchAvailableBooks();
      fetchBorrowedBooks();
    } catch (error) {
      setNotification({ type: 'error', message: 'Failed to return book' });
    } finally {
      setReturnLoading(null);
    }
  };

  const isOverdue = (dueDate: string) => {
    return new Date(dueDate) < new Date();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {notification && (
        <Notification
          type={notification.type}
          message={notification.message}
          onClose={() => setNotification(null)}
        />
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Student Dashboard</h1>
          <p className="text-gray-600">Browse and manage your library books</p>
        </div>
        <div className="text-right">
          <div className="text-sm text-gray-600">Welcome back,</div>
          <div className="font-medium text-gray-900">{user?.name}</div>
          <div className="text-xs text-blue-600">{user?.course} - Semester {user?.semester}</div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex">
            <button
              onClick={() => setActiveTab('available')}
              className={`py-4 px-6 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'available'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Available Books ({availableBooks.length})
            </button>
            <button
              onClick={() => setActiveTab('borrowed')}
              className={`py-4 px-6 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'borrowed'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              My Borrowed Books ({borrowedBooks.length})
            </button>
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'available' && (
            <div className="space-y-6">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Search available books..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredBooks.map((book) => (
                  <div key={book.book_id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between mb-3">
                      <BookOpen className="w-8 h-8 text-blue-500 flex-shrink-0" />
                      <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full">
                        {book.quantity} available
                      </span>
                    </div>
                    
                    <h3 className="font-semibold text-gray-900 mb-2">{book.title}</h3>
                    <p className="text-sm text-gray-600 mb-1">by {book.author}</p>
                    
                    <div className="space-y-1 mb-4">
                      {book.category && (
                        <span className="inline-block text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                          {book.category}
                        </span>
                      )}
                      {book.year && (
                        <div className="text-xs text-gray-500">Published: {book.year}</div>
                      )}
                      {book.publisher && (
                        <div className="text-xs text-gray-500">{book.publisher}</div>
                      )}
                    </div>

                    <button
                      onClick={() => handleBorrowBook(book.book_id)}
                      disabled={borrowLoading === book.book_id || book.quantity === 0}
                      className="w-full px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                    >
                      {borrowLoading === book.book_id ? (
                        <LoadingSpinner size="sm" />
                      ) : (
                        'Borrow Book'
                      )}
                    </button>
                  </div>
                ))}
              </div>

              {filteredBooks.length === 0 && (
                <div className="text-center py-12">
                  <BookOpen className="mx-auto h-12 w-12 text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900">No books found</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {searchTerm ? 'Try adjusting your search criteria.' : 'No books are currently available.'}
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'borrowed' && (
            <div className="space-y-4">
              {borrowedBooks.map((transaction) => (
                <div key={transaction.transaction_id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <BookOpen className="w-8 h-8 text-blue-500" />
                      <div>
                        <h3 className="font-semibold text-gray-900">{transaction.book_title}</h3>
                        <p className="text-sm text-gray-600">by {transaction.book_author}</p>
                        {transaction.book_category && (
                          <span className="inline-block mt-1 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                            {transaction.book_category}
                          </span>
                        )}
                      </div>
                    </div>
                    
                    <div className="text-right space-y-2">
                      <div className="text-sm">
                        <div className="text-gray-600">Borrowed: {formatDate(transaction.issue_date)}</div>
                        <div className={`${isOverdue(transaction.due_date) ? 'text-red-600 font-medium' : 'text-gray-600'}`}>
                          Due: {formatDate(transaction.due_date)}
                          {isOverdue(transaction.due_date) && (
                            <span className="ml-1 text-xs bg-red-100 text-red-800 px-2 py-1 rounded">OVERDUE</span>
                          )}
                        </div>
                      </div>
                      
                      <button
                        onClick={() => handleReturnBook(transaction.transaction_id, transaction.book_id)}
                        disabled={returnLoading === transaction.transaction_id}
                        className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center"
                      >
                        {returnLoading === transaction.transaction_id ? (
                          <LoadingSpinner size="sm" />
                        ) : (
                          <>
                            <ArrowLeft className="w-4 h-4 mr-1" />
                            Return Book
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {borrowedBooks.length === 0 && (
                <div className="text-center py-12">
                  <BookOpen className="mx-auto h-12 w-12 text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900">No borrowed books</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    You haven't borrowed any books yet. Browse available books to get started.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};