'use client'
import { assets } from '@/assets/assets'
import { useAppContext } from '@/context/AppContext'
import { useUser } from '@clerk/nextjs'
import Image from 'next/image'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

const OrderPlaced = () => {

  const { router, setCartItems } = useAppContext()
  const { isLoaded, isSignedIn } = useUser()
  const [isVerifying, setIsVerifying] = useState(true)
  const [showSuccess, setShowSuccess] = useState(false)

  useEffect(() => {
    const handleOrderSuccess = async () => {
      try {
        const urlParams = new URLSearchParams(window.location.search)
        const sessionId = urlParams.get('session_id')
        
        if (sessionId) {
          // Payment completed via Stripe - wait for Clerk to load
          if (!isLoaded) {
            return // Wait for Clerk to load
          }
          
          if (!isSignedIn) {
            // Session expired, redirect to login
            toast.error('Session expired. Please login to view your orders.')
            router.push('/sign-in')
            return
          }
          
          // Clear cart and show success
          setCartItems({})
          setShowSuccess(true)
          setIsVerifying(false)
          toast.success('Order Placed Successfully!')
          
          // Wait longer before redirecting to allow session to fully restore
          setTimeout(() => {
            router.push('/my-orders')
          }, 4000)
        } else {
          // Direct access without session_id (original flow)
          setIsVerifying(false)
          setTimeout(() => {
            router.push('/my-orders')
          }, 3000)
        }
      } catch (error) {
        setIsVerifying(false)
        setTimeout(() => {
          router.push('/my-orders')
        }, 3000)
      }
    }

    handleOrderSuccess()
  }, [router, setCartItems, isLoaded, isSignedIn])

  return (
    <div className='h-screen flex flex-col justify-center items-center gap-5'>
      <div className="flex justify-center items-center relative">
        <Image className="absolute p-5" src={assets.checkmark} alt='' />
        <div className="animate-spin rounded-full h-24 w-24 border-4 border-t-green-300 border-gray-200"></div>
      </div>
      <div className="text-center text-2xl font-semibold">
        {isVerifying ? 'Verifying Payment...' : showSuccess ? 'Order Placed Successfully!' : 'Order Placed Successfully'}
      </div>
      {showSuccess && (
        <div className="text-center mt-4">
          <p className="text-gray-600 mb-4">Redirecting to your orders...</p>
          <button 
            onClick={() => router.push('/my-orders')}
            className="bg-orange-600 text-white px-6 py-2 rounded hover:bg-orange-700"
          >
            View My Orders
          </button>
        </div>
      )}
    </div>
  )
}

export default OrderPlaced