import SignUpPage from '@/components/Signup'
import { Suspense } from 'react'

const Signup = () => {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SignUpPage />
    </Suspense>
  )
}

export default Signup