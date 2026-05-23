import { useState } from 'react';
import { useNavigate, Link } from 'react-router';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { register } from '../utils/auth';
import { authAPI } from '../services/api';
import { toast } from 'sonner';
import { UserRole } from '../types';
import { Eye, EyeOff } from 'lucide-react';

const SECURITY_QUESTIONS = [
  "What was the name of your first pet?",
  "What is your mother's maiden name?",
  "What city were you born in?",
  "What was the name of your first school?",
  "What is your favourite food?",
  "What was your childhood nickname?",
  "What is the name of your best friend?",
  "What was the make of your first car?",
];

export function RegisterPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: '' as UserRole,
    phone: '',
    address: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [securityQs, setSecurityQs] = useState([
    { question: '', answer: '' },
    { question: '', answer: '' },
    { question: '', answer: '' },
  ]);
  const [isLoading, setIsLoading] = useState(false);

  // Get available questions for each slot (avoid duplicates)
  const usedQuestions = securityQs.map(q => q.question).filter(Boolean);
  const availableFor = (idx: number) =>
    SECURITY_QUESTIONS.filter(q => !usedQuestions.includes(q) || securityQs[idx].question === q);

  const updateSecurityQ = (idx: number, field: 'question' | 'answer', value: string) => {
    setSecurityQs(prev => prev.map((q, i) => i === idx ? { ...q, [field]: value } : q));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate security questions
    for (let i = 0; i < 3; i++) {
      if (!securityQs[i].question) {
        toast.error(`Please select security question ${i + 1}`);
        return;
      }
      if (!securityQs[i].answer.trim()) {
        toast.error(`Please answer security question ${i + 1}`);
        return;
      }
    }

    setIsLoading(true);
    try {
      const user = await register(formData);

      // Save security questions after registration
      try {
        await authAPI.setSecurityQuestions(securityQs);
      } catch {
        // Non-fatal — user is registered, questions can be set later
        console.warn('Could not save security questions');
      }

      toast.success(`Welcome, ${user.name}! Your account has been created.`);
      navigate('/');
    } catch (err: any) {
      toast.error(err.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create Account</CardTitle>
        <CardDescription>Join Zero Hunger Connect to make a difference</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Basic Info */}
          <div className="space-y-2">
            <Label htmlFor="name">Full Name / Organization Name</Label>
            <Input
              id="name"
              placeholder="John Doe"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="your@email.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
                minLength={6}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label>I am a...</Label>
            <Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value as UserRole })}>
              <SelectTrigger>
                <SelectValue placeholder="Select your role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="donor">Donor (Restaurant, Household, Store)</SelectItem>
                <SelectItem value="receiver">Receiver (Individual in need)</SelectItem>
                <SelectItem value="volunteer">Volunteer (Help with delivery)</SelectItem>
                <SelectItem value="ngo">NGO / Community Organization</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone Number</Label>
            <Input
              id="phone"
              type="tel"
              placeholder="+91 98765 43210"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Input
              id="address"
              placeholder="Bengaluru, Karnataka"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              required
            />
          </div>

          {/* Security Questions */}
          <div className="pt-2 border-t border-gray-200">
            <p className="text-sm font-medium text-gray-700 mb-1">Security Questions</p>
            <p className="text-xs text-gray-500 mb-3">
              These will be used to verify your identity if you forget your password.
            </p>
            {securityQs.map((sq, idx) => (
              <div key={idx} className="space-y-2 mb-4">
                <Label>Question {idx + 1}</Label>
                <Select
                  value={sq.question}
                  onValueChange={(v) => updateSecurityQ(idx, 'question', v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a question..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availableFor(idx).map(q => (
                      <SelectItem key={q} value={q}>{q}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {sq.question && (
                  <Input
                    placeholder="Your answer"
                    value={sq.answer}
                    onChange={(e) => updateSecurityQ(idx, 'answer', e.target.value)}
                    required
                  />
                )}
              </div>
            ))}
          </div>

          <Button
            type="submit"
            className="w-full bg-green-600 hover:bg-green-700"
            disabled={isLoading || !formData.role}
          >
            {isLoading ? 'Creating Account...' : 'Create Account'}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex justify-center">
        <p className="text-sm text-gray-600">
          Already have an account?{' '}
          <Link to="/login" className="text-green-600 hover:text-green-700 font-medium">
            Login
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
