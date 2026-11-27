import { ReactNode, createContext, useContext, useState } from 'react';
export interface Review {
  id: string;
  productId: number;
  name: string;
  rating: number;
  text: string;
  date: string;
}
interface ReviewsContextType {
  reviews: Record<number, Review[]>;
  addReview: (
  productId: number,
  review: Omit<Review, 'id' | 'productId' | 'date'>)
  => void;
  getReviews: (productId: number) => Review[];
}
const initialReviews: Record<number, Review[]> = {};
const ReviewsContext = createContext<ReviewsContextType | undefined>(undefined);
export function ReviewsProvider({ children }: {children: ReactNode;}) {
  const [reviews, setReviews] =
  useState<Record<number, Review[]>>(initialReviews);
  const addReview = (
  productId: number,
  reviewData: Omit<Review, 'id' | 'productId' | 'date'>) =>
  {
    const newReview: Review = {
      ...reviewData,
      id: Math.random().toString(36).substring(2, 9),
      productId,
      date: new Date().toISOString().split('T')[0]
    };
    setReviews((prev) => ({
      ...prev,
      [productId]: [newReview, ...(prev[productId] || [])]
    }));
  };
  const getReviews = (productId: number) => {
    return reviews[productId] || [];
  };
  return (
    <ReviewsContext.Provider
      value={{
        reviews,
        addReview,
        getReviews
      }}>
      
      {children}
    </ReviewsContext.Provider>);

}
export function useReviews() {
  const context = useContext(ReviewsContext);
  if (context === undefined) {
    throw new Error('useReviews must be used within a ReviewsProvider');
  }
  return context;
}
