using System;
using System.Runtime.InteropServices;

namespace STM8Burn;

public class qudong
{
	public enum ChangeWindowMessageFilterFlags : uint
	{
		Add = 1u,
		Remove
	}

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint CSetWorkingDir(string FilePath);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint ESetPreferences(byte iPreference, bool bState);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint CGetKeyValue(string FileName, string Path, string keyname, ref int buff);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint CGetList(string FileName, string buff, ref string buffsize);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint ESelectHard(string HardName, string Protocol, bool bDemo);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint ESelectDevice(string Devicename);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint ECloseComm();

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint ESelectPort(string PortNumber);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint EGetId(string name, ref int uid);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint ELoadFile(string FileName, int uid);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate int EAllRead(int uid);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint EProgAll(int uid);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint ECheckSum(int uid, ref int FileCheckSum, ref int MemoryCheckSum);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint EVerifyAll(int uid);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint EEraseAll(int uid);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint HBeforeRead();

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate uint HReadByte(int legth, int FirstAddr, int EndAddr, ref byte data);

	[UnmanagedFunctionPointer(CallingConvention.Cdecl, CharSet = CharSet.Ansi)]
	public delegate bool ChangeWindowMessageFilter(uint msg, ChangeWindowMessageFilterFlags flags);

	private static uint SettingFlag;

	private static uint GetIdFuncFlag;

	private static uint LoadFileFuncFlag;

	private static uint ReadAllFuncFlag;

	private static uint ReadAreaFuncFlag;

	private static uint ProgAllFuncFlag;

	private static uint CheckSumFuncFlag;

	private static uint CloseComFuncFlag;

	private static int idcard;

	private DllInvoke eprcore60 = new DllInvoke("eprcore60.dll");

	private DllInvoke dbca60 = new DllInvoke("dbca60.dll");

	private DllInvoke aplSwim = new DllInvoke("HaplSwim.dll");

	public uint Setting(string Device, ref string FilePath)
	{
		CSetWorkingDir cSetWorkingDir = (CSetWorkingDir)dbca60.Invoke("CSetWorkingDir", typeof(CSetWorkingDir));
		CGetKeyValue cGetKeyValue = (CGetKeyValue)dbca60.Invoke("CGetKeyValue", typeof(CGetKeyValue));
		ESelectHard eSelectHard = (ESelectHard)eprcore60.Invoke("ESelectHard", typeof(ESelectHard));
		ESelectDevice eSelectDevice = (ESelectDevice)eprcore60.Invoke("ESelectDevice", typeof(ESelectDevice));
		ESelectPort eSelectPort = (ESelectPort)eprcore60.Invoke("ESelectPort", typeof(ESelectPort));
		ESetPreferences eSetPreferences = (ESetPreferences)eprcore60.Invoke("ESetPreferences", typeof(ESetPreferences));
		FilePath = Environment.CurrentDirectory;
		uint num = cSetWorkingDir(FilePath);
		uint num2 = eSelectHard("ST-LINK", "SWIM", bDemo: false);
		uint num3 = eSelectDevice(Device);
		uint num4 = eSelectPort("USB");
		uint num5 = eSetPreferences(1, bState: false);
		SettingFlag = num & num2 & num3 & num4 & num5;
		return SettingFlag;
	}

	public uint GetIdFunc(string Area)
	{
		EGetId eGetId = (EGetId)eprcore60.Invoke("EGetId", typeof(EGetId));
		GetIdFuncFlag = eGetId(Area, ref idcard);
		return GetIdFuncFlag;
	}

	public uint LoadFileFunc(string FilePath)
	{
		ELoadFile eLoadFile = (ELoadFile)eprcore60.Invoke("ELoadFile", typeof(ELoadFile));
		if (GetIdFuncFlag == 1)
		{
			LoadFileFuncFlag = eLoadFile(FilePath, idcard);
		}
		else
		{
			LoadFileFuncFlag = 0u;
		}
		return LoadFileFuncFlag;
	}

	public uint ReadAllFunc()
	{
		EAllRead eAllRead = (EAllRead)eprcore60.Invoke("EAllRead", typeof(EAllRead));
		if (GetIdFuncFlag == 1)
		{
			ReadAllFuncFlag = (uint)eAllRead(idcard);
		}
		else
		{
			ReadAllFuncFlag = 0u;
		}
		return ReadAllFuncFlag;
	}

	public uint ReadAreaFunc(int Addr, ref byte data)
	{
		HBeforeRead hBeforeRead = (HBeforeRead)aplSwim.Invoke("HBeforeRead", typeof(HBeforeRead));
		HReadByte hReadByte = (HReadByte)aplSwim.Invoke("HReadByte", typeof(HReadByte));
		hBeforeRead();
		ReadAreaFuncFlag = hReadByte(4, Addr, 2, ref data);
		return ReadAreaFuncFlag;
	}

	public uint ProgAllFunc()
	{
		EProgAll eProgAll = (EProgAll)eprcore60.Invoke("EProgAll", typeof(EProgAll));
		if (LoadFileFuncFlag == 1)
		{
			ProgAllFuncFlag = eProgAll(idcard);
			if (VerifyFunc() != 1)
			{
				ProgAllFuncFlag = 2u;
			}
		}
		else
		{
			ProgAllFuncFlag = 0u;
		}
		return ProgAllFuncFlag;
	}

	public uint CheckSumFunc(ref int FileSum, ref int MemSum)
	{
		ECheckSum eCheckSum = (ECheckSum)eprcore60.Invoke("ECheckSum", typeof(ECheckSum));
		if (LoadFileFuncFlag == 1 || ReadAllFuncFlag == 1)
		{
			CheckSumFuncFlag = eCheckSum(idcard, ref FileSum, ref MemSum);
		}
		else
		{
			CheckSumFuncFlag = 0u;
		}
		return CheckSumFuncFlag;
	}

	public uint VerifyFunc()
	{
		EVerifyAll eVerifyAll = (EVerifyAll)eprcore60.Invoke("EVerifyAll", typeof(EVerifyAll));
		return eVerifyAll(idcard);
	}

	public uint CloseComFunc()
	{
		ECloseComm eCloseComm = (ECloseComm)eprcore60.Invoke("ECloseComm", typeof(ECloseComm));
		CloseComFuncFlag = eCloseComm();
		return CloseComFuncFlag;
	}
}
