import SignInPage from '@/components/Signin'
import React, { Suspense } from 'react'

const Sign = () => {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SignInPage/>
    </Suspense>
  )
}

export default Sign